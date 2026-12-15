import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { config } from "../config.js";
import { fetchClientMetadata, isClientMetadataUrl } from "./oauthClientMetadata.js";

// Serveur d'autorisation OAuth 2.1 de la connexion MCP (docs/mcp.md).
// Choix structurants :
// - clients publics uniquement (aucun secret), PKCE S256 obligatoire ;
// - jetons opaques, stockés sous forme de hash SHA-256 comme les sessions :
//   révocables et sans clé de signature à protéger ;
// - jeton de rafraîchissement à usage unique ; le rejouer révoque l'accès,
//   sauf dans la minute qui suit la rotation, où il rend la même paire ;
// - une autorisation a une durée maximale, que l'usage ne prolonge pas.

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
// perdue, deux processus) n'est pas traité comme un vol de jeton : il reçoit
// la paire déjà émise (audit de décembre 2026, IA-04).
export const REFRESH_REPLAY_GRACE_MS = 60_000;
// Une adresse de document de client qui n'a rien donné n'est pas relue tout
// de suite (audit de décembre 2026, IA-05).
const CLIENT_METADATA_MISS_TTL_MS = 10 * 60 * 1000;
const CLIENT_METADATA_MISS_MAX = 500;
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
const metadataMisses = new Map<string, number>();

// Tests : oublie les échecs mémorisés.
export function resetClientMetadataMisses() {
  metadataMisses.clear();
}

// `allowFetch` : consulté seulement quand une requête sortante va partir.
type MetadataGuard = { allowFetch?: () => Promise<boolean> };

async function resolveMetadataClient(prisma: PrismaClient, clientId: string, guard: MetadataGuard = {}) {
  const known = await prisma.oAuthClient.findUnique({ where: { clientId } });
  if (known?.metadataFetchedAt && Date.now() - known.metadataFetchedAt.getTime() < CLIENT_METADATA_TTL_MS) return known;
  const fallback = known?.metadataFetchedAt ? known : null;
  // Échec récent pour cette adresse : aucune nouvelle requête sortante.
  const missedAt = metadataMisses.get(clientId);
  if (missedAt && Date.now() - missedAt < CLIENT_METADATA_MISS_TTL_MS) return fallback;
  // Quota du compte atteint : on s'en tient à ce qui est déjà connu.
  if (guard.allowFetch && !(await guard.allowFetch())) return fallback;
  try {
    const document = await fetchClientMetadata(clientId);
    if (document.client_id !== clientId) throw new Error("client_id mismatch");
    const data = {
      name: cleanDisplayText(document.client_name, 80) || new URL(clientId).hostname,
      clientUri: httpsUrlOrNull(document.client_uri),
      redirectUris: validRedirectUris(document.redirect_uris),
      metadataFetchedAt: new Date(),
    };
    metadataMisses.delete(clientId);
    return await prisma.oAuthClient.upsert({ where: { clientId }, create: { clientId, ...data }, update: data });
  } catch {
    if (metadataMisses.size >= CLIENT_METADATA_MISS_MAX) metadataMisses.delete(metadataMisses.keys().next().value as string);
    metadataMisses.set(clientId, Date.now());
    // Document injoignable : la dernière version connue reste valable.
    return fallback;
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

export async function checkAuthorizeRequest(prisma: PrismaClient, params: AuthorizeParams, frontendUrl: string, guard: MetadataGuard = {}): Promise<AuthorizeCheck> {
  const urls = oauthUrls(frontendUrl);
  if (typeof params.client_id !== "string" || !params.client_id || params.client_id.length > 500) {
    return { outcome: "invalid", message: "Cette demande de connexion est incomplète (application inconnue)." };
  }
  const client = isClientMetadataUrl(params.client_id)
    ? await resolveMetadataClient(prisma, params.client_id, guard)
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
  guard: MetadataGuard = {},
) {
  const check = await checkAuthorizeRequest(prisma, params, frontendUrl, guard);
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
type TokenPair = { access_token: string; token_type: "Bearer"; expires_in: number; refresh_token: string; scope: string };

// Fin de vie d'une autorisation, comptée depuis l'accord de l'utilisateur.
export function grantEnd(grant: { createdAt: Date }) {
  return grant.createdAt.getTime() + config.oauthGrantMaxAgeDays * 24 * 60 * 60 * 1000;
}

const tokenPair = (accessToken: string, refreshToken: string, accessExpiresAt: number, scope: string, now: number): TokenPair => ({
  access_token: accessToken,
  token_type: "Bearer",
  expires_in: Math.max(1, Math.round((accessExpiresAt - now) / 1000)),
  refresh_token: refreshToken,
  scope,
});

// Aucun jeton ne vit plus longtemps que l'autorisation dont il dépend.
async function issueTokenPair(db: TokenClient, grant: { id: string; createdAt: Date }, scope: string) {
  const accessToken = newToken("otb_at");
  const refreshToken = newToken("otb_rt");
  const now = Date.now();
  const end = grantEnd(grant);
  const accessExpiresAt = Math.min(now + ACCESS_TOKEN_TTL_SECONDS * 1000, end);
  await db.oAuthToken.create({
    data: {
      grantId: grant.id,
      accessHash: hashOAuthToken(accessToken),
      refreshHash: hashOAuthToken(refreshToken),
      accessExpiresAt: new Date(accessExpiresAt),
      refreshExpiresAt: new Date(Math.min(now + REFRESH_TOKEN_TTL_SECONDS * 1000, end)),
    },
  });
  return { pair: tokenPair(accessToken, refreshToken, accessExpiresAt, scope, now), accessExpiresAt };
}

// Paire suivante gardée pour le rejeu : AES-256-GCM, clé dérivée du jeton de
// rafraîchissement que le client vient de présenter. La base n'en garde que
// le SHA-256, dont cette clé ne se déduit pas : une copie de la base ne livre
// donc aucun jeton.
const replayKey = (refreshToken: string) => Buffer.from(hkdfSync("sha256", refreshToken, "otabill-oauth-refresh-replay", "pair", 32));

function sealPair(refreshToken: string, value: { a: string; r: string; e: number }) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", replayKey(refreshToken), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

function openPair(refreshToken: string, sealed: string): { a: string; r: string; e: number } | null {
  try {
    const raw = Buffer.from(sealed, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", replayKey(refreshToken), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const value = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8"));
    return typeof value?.a === "string" && typeof value?.r === "string" && typeof value?.e === "number" ? value : null;
  } catch {
    return null;
  }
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
    return (await issueTokenPair(tx, grant, record.scope)).pair;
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
  const presented = body.refresh_token;
  const scope = record.grant.scope;
  // Jeton déjà tourné. Dans le délai de grâce, le client retrouve la paire
  // émise à la rotation (réponse perdue, deux processus) ; après, c'est un
  // jeton volé ou périmé et toute l'autorisation tombe.
  const replay = async (row: { rotatedAt: Date | null; replayCipher: string | null }) => {
    const age = row.rotatedAt ? Date.now() - row.rotatedAt.getTime() : Infinity;
    if (age > REFRESH_REPLAY_GRACE_MS) {
      await revokeGrant(prisma, { id: record.grantId });
      throw invalidGrant("Refresh token already used");
    }
    const next = row.replayCipher ? openPair(presented, row.replayCipher) : null;
    if (!next || next.e <= Date.now()) throw invalidGrant("Refresh token already used");
    return tokenPair(next.a, next.r, next.e, scope, Date.now());
  };
  if (record.rotatedAt) return replay(record);
  if (record.refreshExpiresAt.getTime() <= Date.now()) throw invalidGrant("Refresh token expired");
  if (grantEnd(record.grant) <= Date.now()) {
    await revokeGrant(prisma, { id: record.grantId });
    throw invalidGrant("Connection expired: the user must authorize the application again");
  }
  if (!accountUsable(record.grant.user)) throw invalidGrant("Account unavailable");

  const issued = await prisma.$transaction(async (tx) => {
    const now = new Date();
    // Le jeton est pris avant toute émission : deux rotations simultanées ne
    // créent qu'une paire.
    const rotated = await tx.oAuthToken.updateMany({ where: { id: record.id, rotatedAt: null }, data: { rotatedAt: now, accessExpiresAt: now } });
    if (rotated.count !== 1) return null;
    await tx.oAuthToken.deleteMany({
      where: { grantId: record.grantId, rotatedAt: { lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
    });
    const { pair, accessExpiresAt } = await issueTokenPair(tx, record.grant, scope);
    await tx.oAuthToken.update({
      where: { id: record.id },
      data: { replayCipher: sealPair(presented, { a: pair.access_token, r: pair.refresh_token, e: accessExpiresAt }) },
    });
    return pair;
  });
  if (issued) return issued;
  // Une rotation simultanée a gagné : sa paire sert aux deux appels.
  const winner = await prisma.oAuthToken.findUnique({ where: { id: record.id }, select: { rotatedAt: true, replayCipher: true } });
  if (!winner) throw invalidGrant("Refresh token already used");
  return replay(winner);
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
  // Jeton émis avant la règle de durée maximale : l'âge de l'autorisation
  // fait foi, pas l'échéance écrite sur le jeton.
  if (grantEnd(record.grant) <= Date.now()) return null;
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
  const now = new Date();
  const oldest = new Date(now.getTime() - config.oauthGrantMaxAgeDays * 24 * 60 * 60 * 1000);
  const grants = await prisma.oAuthGrant.findMany({
    where: { userId, revokedAt: null, createdAt: { gt: oldest }, tokens: { some: { refreshExpiresAt: { gt: now }, rotatedAt: null } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 50,
    select: { id: true, scope: true, createdAt: true, lastUsedAt: true, client: { select: { name: true, clientUri: true, redirectUris: true } } },
  });
  return grants.map((grant) => ({
    id: grant.id,
    clientName: grant.client.name,
    clientUri: grant.client.clientUri,
    // Ce qui identifie vraiment l'application : où elle reçoit l'accès.
    clientTarget: redirectTarget(grant.client.redirectUris[0] ?? "")?.target ?? null,
    scopes: scopesFromString(grant.scope),
    createdAt: grant.createdAt,
    lastUsedAt: grant.lastUsedAt,
    // Fin de la connexion : l'utilisateur devra la refaire à cette date.
    expiresAt: new Date(grantEnd(grant)),
  }));
}

// Destination d'une adresse de retour, telle qu'on la montre à l'utilisateur :
// le nom de domaine pour un site, « localhost:port » pour une application
// installée, le schéma pour une application mobile. Le nom qu'un client se
// donne est libre et non vérifié ; cette destination, elle, est celle où
// l'accès est réellement remis (audit de décembre 2026, IA-05).
export function redirectTarget(redirectUri: string) {
  try {
    const url = new URL(redirectUri);
    const web = url.protocol === "https:" || url.protocol === "http:";
    return { target: web ? url.host : url.protocol.replace(/:$/, ""), local: url.protocol === "http:", app: !web };
  } catch {
    return null;
  }
}
