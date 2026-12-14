import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { fetchClientMetadata, isClientMetadataUrl } from "./oauthClientMetadata.js";

// Serveur d'autorisation OAuth 2.1 de la connexion MCP (docs/mcp.md).
// Choix structurants :
// - clients publics uniquement (aucun secret), PKCE S256 obligatoire ;
// - jetons opaques, stockés sous forme de hash SHA-256 comme les sessions :
//   révocables et sans clé de signature à protéger ;
// - jeton de rafraîchissement à usage unique ; le rejouer révoque l'accès.

// « otabill:write » (création et édition de brouillons) et « otabill:act »
// (émettre et envoyer depuis l'aperçu) ne sont jamais accordés par défaut :
// l'utilisateur les active explicitement sur l'écran de consentement.
export const OAUTH_SCOPES = ["otabill:read", "otabill:propose", "otabill:write", "otabill:act"] as const;
export const OPT_IN_SCOPES: readonly string[] = ["otabill:write", "otabill:act"];
export type OAuthScope = (typeof OAUTH_SCOPES)[number];

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;
export const AUTHORIZATION_CODE_TTL_SECONDS = 5 * 60;
// Un client qui rejoue un rafraîchissement juste après la rotation (réponse
// perdue, deux processus) n'est pas traité comme un vol de jeton.
const REFRESH_REPLAY_GRACE_MS = 60_000;
const MAX_REDIRECT_URIS = 10;
const MAX_URI_LENGTH = 2000;
const STALE_CLIENT_DAYS = 30;
const LAST_USED_THROTTLE_MS = 60_000;
const CLIENT_METADATA_TTL_MS = 60 * 60 * 1000;

const BLOCKED_REDIRECT_SCHEMES = new Set(["javascript:", "data:", "vbscript:", "file:", "blob:", "about:", "ws:", "wss:", "ftp:"]);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export class OAuthError extends Error {
  constructor(
    public readonly code: string,
    public readonly description: string,
    public readonly statusCode = 400,
  ) {
    super(description);
  }
}

export function oauthUrls(frontendUrl: string) {
  const issuer = frontendUrl.replace(/\/+$/, "");
  return {
    issuer,
    resource: `${issuer}/mcp`,
    resourceMetadata: `${issuer}/.well-known/oauth-protected-resource/mcp`,
    authorizationEndpoint: `${issuer}/oauth/authorize`,
    tokenEndpoint: `${issuer}/api/oauth/token`,
    registrationEndpoint: `${issuer}/api/oauth/register`,
    revocationEndpoint: `${issuer}/api/oauth/revoke`,
  };
}

export function hashOAuthToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function newToken(prefix: string) {
  return `${prefix}_${randomBytes(32).toString("base64url")}`;
}

// Scopes demandés -> scopes accordés, dans un ordre canonique. Sans demande,
// tout est proposé ; les scopes inconnus sont ignorés (RFC 6749, section 3.3).
export function resolveScopes(raw: unknown): OAuthScope[] | null {
  if (raw === undefined || raw === null || raw === "") return [...OAUTH_SCOPES];
  if (typeof raw !== "string" || raw.length > 500) return null;
  const requested = new Set(raw.split(/\s+/).filter(Boolean));
  const granted = OAUTH_SCOPES.filter((scope) => requested.has(scope));
  return granted.length ? granted : null;
}

export function scopesFromString(scope: string): OAuthScope[] {
  const stored = new Set(scope.split(" "));
  return OAUTH_SCOPES.filter((item) => stored.has(item));
}

function isLoopbackHttp(url: URL) {
  return url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname);
}

// URI de redirection acceptables : https, http sur la boucle locale (clients
// en ligne de commande), ou schéma privé d'application (RFC 8252). Les
// schémas capables d'exécuter du code ou de lire un fichier sont refusés.
export function normalizeRedirectUri(value: unknown): string | null {
  if (typeof value !== "string" || !value || value.length > MAX_URI_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.hash || url.username || url.password) return null;
  if (url.protocol === "https:") return value;
  if (url.protocol === "http:") return isLoopbackHttp(url) ? value : null;
  if (BLOCKED_REDIRECT_SCHEMES.has(url.protocol)) return null;
  return /^[a-z][a-z0-9+.-]*:$/.test(url.protocol) ? value : null;
}

// Correspondance exacte, sauf le port des redirections en boucle locale : les
// clients natifs écoutent sur un port éphémère (RFC 8252, section 7.3).
export function redirectUriMatches(registered: string[], candidate: string) {
  if (registered.includes(candidate)) return true;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return false;
  }
  if (!isLoopbackHttp(url)) return false;
  return registered.some((item) => {
    try {
      const known = new URL(item);
      return isLoopbackHttp(known) && known.hostname === url.hostname
        && known.pathname === url.pathname && known.search === url.search;
    } catch {
      return false;
    }
  });
}

function cleanDisplayText(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  // Nom affiché sur l'écran de consentement : une seule ligne, sans caractère
  // de contrôle ni d'inversion du sens d'écriture.
  return value.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function httpsUrlOrNull(value: unknown) {
  if (typeof value !== "string" || value.length > MAX_URI_LENGTH) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function validRedirectUris(uris: unknown) {
  if (!Array.isArray(uris) || uris.length < 1 || uris.length > MAX_REDIRECT_URIS) {
    throw new OAuthError("invalid_redirect_uri", `redirect_uris doit contenir entre 1 et ${MAX_REDIRECT_URIS} adresses.`);
  }
  const redirectUris: string[] = [];
  for (const uri of uris) {
    const normalized = normalizeRedirectUri(uri);
    if (!normalized) {
      throw new OAuthError("invalid_redirect_uri", "Chaque redirect_uri doit être en https, en http sur localhost, ou un schéma d'application.");
    }
    if (!redirectUris.includes(normalized)) redirectUris.push(normalized);
  }
  return redirectUris;
}

// Client identifié par l'URL de son document de métadonnées (CIMD) : le
// document est relu au plus une fois par heure et doit se désigner lui-même.
async function resolveMetadataClient(prisma: PrismaClient, clientId: string) {
  const known = await prisma.oAuthClient.findUnique({ where: { clientId } });
  if (known?.metadataFetchedAt && Date.now() - known.metadataFetchedAt.getTime() < CLIENT_METADATA_TTL_MS) return known;
  try {
    const document = await fetchClientMetadata(clientId);
    if (document.client_id !== clientId) throw new Error("client_id mismatch");
    const data = {
      name: cleanDisplayText(document.client_name, 80) || new URL(clientId).hostname,
      clientUri: httpsUrlOrNull(document.client_uri),
      redirectUris: validRedirectUris(document.redirect_uris),
      metadataFetchedAt: new Date(),
    };
    return await prisma.oAuthClient.upsert({ where: { clientId }, create: { clientId, ...data }, update: data });
  } catch {
    // Document injoignable : la dernière version connue reste valable.
    return known?.metadataFetchedAt ? known : null;
  }
}

export async function registerClient(prisma: PrismaClient, body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new OAuthError("invalid_client_metadata", "Le corps doit être un objet JSON.");
  }
  const metadata = body as Record<string, unknown>;
  const redirectUris = validRedirectUris(metadata.redirect_uris);
  const grantTypes = metadata.grant_types;
  if (grantTypes !== undefined && (!Array.isArray(grantTypes) || !grantTypes.includes("authorization_code"))) {
    throw new OAuthError("invalid_client_metadata", "Seul le parcours authorization_code est pris en charge.");
  }
  const responseTypes = metadata.response_types;
  if (responseTypes !== undefined && (!Array.isArray(responseTypes) || !responseTypes.includes("code"))) {
    throw new OAuthError("invalid_client_metadata", "Seul response_type=code est pris en charge.");
  }

  // Ménage opportuniste : clients jamais autorisés et codes expirés.
  const staleBefore = new Date(Date.now() - STALE_CLIENT_DAYS * 24 * 60 * 60 * 1000);
  await prisma.oAuthAuthorizationCode.deleteMany({ where: { expiresAt: { lt: staleBefore } } });
  await prisma.oAuthClient.deleteMany({ where: { createdAt: { lt: staleBefore }, grants: { none: {} }, codes: { none: {} } } });

  const client = await prisma.oAuthClient.create({
    data: {
      clientId: newToken("otb_client"),
      name: cleanDisplayText(metadata.client_name, 80) || "Client MCP",
      clientUri: httpsUrlOrNull(metadata.client_uri),
      redirectUris,
    },
  });
  // Le serveur impose un client public, quelle que soit la méthode demandée
  // (RFC 7591 : la réponse fait foi).
  return {
    client_id: client.clientId,
    client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
    client_name: client.name,
    ...(client.clientUri ? { client_uri: client.clientUri } : {}),
    redirect_uris: client.redirectUris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
    scope: OAUTH_SCOPES.join(" "),
  };
}

export type AuthorizeParams = {
  response_type?: unknown;
  client_id?: unknown;
  redirect_uri?: unknown;
  scope?: unknown;
  state?: unknown;
  code_challenge?: unknown;
  code_challenge_method?: unknown;
  resource?: unknown;
};

export type AuthorizeCheck =
  // Client ou redirection invalide : on n'y renvoie jamais l'utilisateur.
  | { outcome: "invalid"; message: string }
  // Demande invalide mais client fiable : l'erreur lui est renvoyée.
  | { outcome: "redirect"; redirectTo: string }
  | {
    outcome: "ok";
    client: { id: string; clientId: string; name: string; clientUri: string | null };
    redirectUri: string;
    scopes: OAuthScope[];
    state: string | null;
    codeChallenge: string;
  };

export function buildRedirect(redirectUri: string, params: Record<string, string | null>, issuer: string) {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(params)) {
    if (value !== null) url.searchParams.set(key, value);
  }
  // RFC 9207 : le client peut vérifier quel serveur lui répond.
  url.searchParams.set("iss", issuer);
  return url.href;
}

function sameResource(value: string, resource: string) {
  return value.replace(/\/+$/, "") === resource.replace(/\/+$/, "");
}

export async function checkAuthorizeRequest(prisma: PrismaClient, params: AuthorizeParams, frontendUrl: string): Promise<AuthorizeCheck> {
  const urls = oauthUrls(frontendUrl);
  if (typeof params.client_id !== "string" || !params.client_id || params.client_id.length > 500) {
    return { outcome: "invalid", message: "Cette demande de connexion est incomplète (application inconnue)." };
  }
  const client = isClientMetadataUrl(params.client_id)
    ? await resolveMetadataClient(prisma, params.client_id)
    : await prisma.oAuthClient.findUnique({ where: { clientId: params.client_id } });
  if (!client) {
    return { outcome: "invalid", message: "Cette application n'est pas enregistrée auprès d'OtaBill. Relance la connexion depuis l'application." };
  }
  const redirectUri = typeof params.redirect_uri === "string" && params.redirect_uri
    ? params.redirect_uri
    : (client.redirectUris.length === 1 ? client.redirectUris[0] : "");
  if (!redirectUri || !normalizeRedirectUri(redirectUri) || !redirectUriMatches(client.redirectUris, redirectUri)) {
    return { outcome: "invalid", message: "L'adresse de retour de cette demande ne correspond pas à l'application enregistrée." };
  }

  const state = typeof params.state === "string" && params.state.length <= 2000 ? params.state : null;
  const refuse = (error: string, description: string): AuthorizeCheck => ({
    outcome: "redirect",
    redirectTo: buildRedirect(redirectUri, { error, error_description: description, state }, urls.issuer),
  });

  if (params.response_type !== "code") return refuse("unsupported_response_type", "response_type must be 'code'");
  if (typeof params.code_challenge !== "string" || !/^[A-Za-z0-9_-]{43,128}$/.test(params.code_challenge)) {
    return refuse("invalid_request", "A PKCE code_challenge is required");
  }
  if (params.code_challenge_method !== "S256") return refuse("invalid_request", "code_challenge_method must be S256");
  if (params.resource !== undefined && params.resource !== "" && (typeof params.resource !== "string" || !sameResource(params.resource, urls.resource))) {
    return refuse("invalid_target", `resource must be ${urls.resource}`);
  }
  const scopes = resolveScopes(params.scope);
  if (!scopes) return refuse("invalid_scope", `Supported scopes: ${OAUTH_SCOPES.join(" ")}`);

  return {
    outcome: "ok",
    client: { id: client.id, clientId: client.clientId, name: client.name, clientUri: client.clientUri },
    redirectUri,
    scopes,
    state,
    codeChallenge: params.code_challenge,
  };
}

// Décision de l'utilisateur connecté sur l'écran de consentement.
export async function decideAuthorizeRequest(
  prisma: PrismaClient,
  params: AuthorizeParams,
  decision: { approve: boolean; userId: string; scopes?: unknown },
  frontendUrl: string,
) {
  const check = await checkAuthorizeRequest(prisma, params, frontendUrl);
  if (check.outcome !== "ok") return check;
  // L'utilisateur peut accorder moins que ce que le client demande, jamais
  // plus ; la lecture reste le socle de toute connexion.
  const chosen = Array.isArray(decision.scopes) ? decision.scopes : check.scopes.filter((scope) => !OPT_IN_SCOPES.includes(scope));
  const scopes = check.scopes.filter((scope) => scope === "otabill:read" || chosen.includes(scope));
  const { issuer } = oauthUrls(frontendUrl);
  if (!decision.approve) {
    return {
      outcome: "redirect" as const,
      redirectTo: buildRedirect(check.redirectUri, { error: "access_denied", error_description: "The user denied the request", state: check.state }, issuer),
    };
  }
  const code = newToken("otb_code");
  await prisma.oAuthAuthorizationCode.create({
    data: {
      codeHash: hashOAuthToken(code),
      clientId: check.client.id,
      userId: decision.userId,
      redirectUri: check.redirectUri,
      scope: scopes.join(" "),
      codeChallenge: check.codeChallenge,
      expiresAt: new Date(Date.now() + AUTHORIZATION_CODE_TTL_SECONDS * 1000),
    },
  });
  return { outcome: "redirect" as const, redirectTo: buildRedirect(check.redirectUri, { code, state: check.state }, issuer) };
}

type TokenClient = Pick<PrismaClient, "oAuthToken">;

async function issueTokenPair(db: TokenClient, grantId: string, scope: string) {
  const accessToken = newToken("otb_at");
  const refreshToken = newToken("otb_rt");
  const now = Date.now();
  await db.oAuthToken.create({
    data: {
      grantId,
      accessHash: hashOAuthToken(accessToken),
      refreshHash: hashOAuthToken(refreshToken),
      accessExpiresAt: new Date(now + ACCESS_TOKEN_TTL_SECONDS * 1000),
      refreshExpiresAt: new Date(now + REFRESH_TOKEN_TTL_SECONDS * 1000),
    },
  });
  return {
    access_token: accessToken,
    token_type: "Bearer" as const,
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    refresh_token: refreshToken,
    scope,
  };
}

function verifyPkce(verifier: unknown, challenge: string) {
  if (typeof verifier !== "string" || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const computed = Buffer.from(createHash("sha256").update(verifier).digest("base64url"));
  const expected = Buffer.from(challenge);
  return computed.length === expected.length && timingSafeEqual(computed, expected);
}

const accountUsable = (user: { status: string; emailVerified: boolean }) => user.status === "ACTIVE" && user.emailVerified;
const invalidGrant = (description: string) => new OAuthError("invalid_grant", description);

export async function revokeGrant(prisma: PrismaClient, where: { id: string; userId?: string }) {
  const result = await prisma.oAuthGrant.updateMany({ where: { ...where, revokedAt: null }, data: { revokedAt: new Date() } });
  // Les jetons d'une autorisation révoquée ne servent plus à rien.
  await prisma.oAuthToken.deleteMany({ where: { grantId: where.id, grant: { revokedAt: { not: null }, ...(where.userId ? { userId: where.userId } : {}) } } });
  return result.count > 0;
}

export async function exchangeAuthorizationCode(prisma: PrismaClient, body: Record<string, unknown>) {
  if (typeof body.code !== "string" || typeof body.client_id !== "string") {
    throw new OAuthError("invalid_request", "code and client_id are required");
  }
  const record = await prisma.oAuthAuthorizationCode.findUnique({
    where: { codeHash: hashOAuthToken(body.code) },
    include: { client: true, user: { select: { status: true, emailVerified: true } } },
  });
  if (!record || record.client.clientId !== body.client_id) throw invalidGrant("Unknown authorization code");
  if (record.consumedAt) {
    // Code rejoué : l'autorisation qu'il avait créée est révoquée (OAuth 2.1).
    if (record.grantId) await revokeGrant(prisma, { id: record.grantId });
    throw invalidGrant("Authorization code already used");
  }
  const consumed = await prisma.oAuthAuthorizationCode.updateMany({
    where: { id: record.id, consumedAt: null, expiresAt: { gt: new Date() } },
    data: { consumedAt: new Date() },
  });
  if (consumed.count !== 1) throw invalidGrant("Authorization code expired");
  if (body.redirect_uri !== undefined && body.redirect_uri !== record.redirectUri) throw invalidGrant("redirect_uri mismatch");
  if (!verifyPkce(body.code_verifier, record.codeChallenge)) throw invalidGrant("PKCE verification failed");
  if (!accountUsable(record.user)) throw invalidGrant("Account unavailable");

  return prisma.$transaction(async (tx) => {
    const grant = await tx.oAuthGrant.create({ data: { userId: record.userId, clientId: record.clientId, scope: record.scope } });
    await tx.oAuthAuthorizationCode.update({ where: { id: record.id }, data: { grantId: grant.id } });
    return issueTokenPair(tx, grant.id, record.scope);
  });
}

export async function refreshAccessToken(prisma: PrismaClient, body: Record<string, unknown>) {
  if (typeof body.refresh_token !== "string" || typeof body.client_id !== "string") {
    throw new OAuthError("invalid_request", "refresh_token and client_id are required");
  }
  const record = await prisma.oAuthToken.findUnique({
    where: { refreshHash: hashOAuthToken(body.refresh_token) },
    include: { grant: { include: { client: { select: { clientId: true } }, user: { select: { status: true, emailVerified: true } } } } },
  });
  if (!record || record.grant.client.clientId !== body.client_id || record.grant.revokedAt) throw invalidGrant("Unknown refresh token");
  if (record.rotatedAt) {
    if (Date.now() - record.rotatedAt.getTime() > REFRESH_REPLAY_GRACE_MS) await revokeGrant(prisma, { id: record.grantId });
    throw invalidGrant("Refresh token already used");
  }
  if (record.refreshExpiresAt.getTime() <= Date.now()) throw invalidGrant("Refresh token expired");
  if (!accountUsable(record.grant.user)) throw invalidGrant("Account unavailable");

  return prisma.$transaction(async (tx) => {
    const now = new Date();
    // L'ancien jeton d'accès s'arrête avec la rotation.
    const rotated = await tx.oAuthToken.updateMany({ where: { id: record.id, rotatedAt: null }, data: { rotatedAt: now, accessExpiresAt: now } });
    if (rotated.count !== 1) throw invalidGrant("Refresh token already used");
    await tx.oAuthToken.deleteMany({
      where: { grantId: record.grantId, rotatedAt: { lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
    });
    return issueTokenPair(tx, record.grantId, record.grant.scope);
  });
}

// RFC 7009 : révoquer un jeton coupe toute l'autorisation dont il dépend.
export async function revokeToken(prisma: PrismaClient, token: unknown) {
  if (typeof token !== "string" || !token) return;
  const hash = hashOAuthToken(token);
  const record = await prisma.oAuthToken.findFirst({ where: { OR: [{ accessHash: hash }, { refreshHash: hash }] }, select: { grantId: true } });
  if (record) await revokeGrant(prisma, { id: record.grantId });
}

export type AccessContext = { userId: string; grantId: string; scopes: OAuthScope[]; clientName: string; appsUi: boolean };

export async function authenticateAccessToken(prisma: PrismaClient, token: string): Promise<AccessContext | null> {
  const record = await prisma.oAuthToken.findUnique({
    where: { accessHash: hashOAuthToken(token) },
    include: { grant: { include: { client: { select: { name: true } }, user: { select: { status: true, emailVerified: true } } } } },
  });
  if (!record || record.grant.revokedAt || record.accessExpiresAt.getTime() <= Date.now()) return null;
  if (!accountUsable(record.grant.user)) return null;
  const lastUsed = record.grant.lastUsedAt?.getTime() ?? 0;
  if (Date.now() - lastUsed > LAST_USED_THROTTLE_MS) {
    await prisma.oAuthGrant.update({ where: { id: record.grantId }, data: { lastUsedAt: new Date() } });
  }
  return {
    userId: record.grant.userId,
    grantId: record.grantId,
    scopes: scopesFromString(record.grant.scope),
    clientName: record.grant.client.name,
    appsUi: Boolean(record.grant.appsUi),
  };
}

// Mémorise si le client a déclaré savoir afficher les aperçus (MCP Apps).
export async function setGrantAppsUi(prisma: PrismaClient, grantId: string, appsUi: boolean) {
  await prisma.oAuthGrant.updateMany({ where: { id: grantId, appsUi: !appsUi }, data: { appsUi } });
}

// Prisma call non exécuté, à inclure dans un $transaction : une
// réinitialisation de mot de passe coupe aussi les applications connectées.
export function revokeAllUserGrantsOp(prisma: any, userId: string) {
  return prisma.oAuthGrant.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function listGrants(prisma: PrismaClient, userId: string) {
  const grants = await prisma.oAuthGrant.findMany({
    where: { userId, revokedAt: null, tokens: { some: { refreshExpiresAt: { gt: new Date() }, rotatedAt: null } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 50,
    select: { id: true, scope: true, createdAt: true, lastUsedAt: true, client: { select: { name: true, clientUri: true } } },
  });
  return grants.map((grant) => ({
    id: grant.id,
    clientName: grant.client.name,
    clientUri: grant.client.clientUri,
    scopes: scopesFromString(grant.scope),
    createdAt: grant.createdAt,
    lastUsedAt: grant.lastUsedAt,
  }));
}
