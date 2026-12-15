import rateLimit from "@fastify/rate-limit";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { config } from "../config.js";
import { shortPeriod, takeUsage } from "../services/usage.js";
import {
  checkAuthorizeRequest,
  decideAuthorizeRequest,
  exchangeAuthorizationCode,
  listGrants,
  OAUTH_SCOPES,
  OAuthError,
  oauthUrls,
  redirectTarget,
  refreshAccessToken,
  registerClient,
  revokeGrant,
  revokeToken,
  type AuthorizeParams,
} from "../services/oauth.js";

// Routes OAuth de la connexion MCP (docs/mcp.md). Trois familles :
// - découverte (/.well-known/…) et points d'accès machine (register, token,
//   revoke) : publics, sans cookie, protégés par PKCE et limités par IP ;
// - consentement (/api/oauth/authorize) : session OtaBill obligatoire, la
//   garde d'origine de app.ts protège la décision contre le CSRF ;
// - autorisations accordées (/api/oauth/grants) : session, par tenant.

export const OAUTH_PUBLIC_API_PATHS = ["/api/oauth/register", "/api/oauth/token", "/api/oauth/revoke"];

type OAuthRouteOptions = { enabled?: boolean; frontendUrl?: string };

// Documents de client lus par compte : dix par tranche de dix minutes (audit
// de décembre 2026, IA-05). Une connexion normale en lit un par heure.
export const CLIENT_METADATA_QUOTA = { max: 10, windowMs: 10 * 60_000 };

const AUTHORIZE_KEYS = ["response_type", "client_id", "redirect_uri", "scope", "state", "code_challenge", "code_challenge_method", "resource"] as const;

function authorizeParams(source: unknown): AuthorizeParams {
  const input = source && typeof source === "object" ? source as Record<string, unknown> : {};
  return Object.fromEntries(AUTHORIZE_KEYS.map((key) => [key, input[key]]));
}

function sendOAuthError(reply: FastifyReply, error: unknown) {
  if (error instanceof OAuthError) {
    return reply.code(error.statusCode).send({ error: error.code, error_description: error.description });
  }
  throw error;
}

export function makeOAuthRoutes(options: OAuthRouteOptions = {}): FastifyPluginAsync {
  return async (app) => {
    if (!(options.enabled ?? config.mcpEnabled)) return;
    const frontendUrl = options.frontendUrl ?? config.frontendUrl;
    const urls = oauthUrls(frontendUrl);

    await app.register(rateLimit, { global: false, keyGenerator: (request) => request.ip });
    const limit = (max: number) => ({ config: { rateLimit: { max, timeWindow: "1 minute" } } });

    // Le point d'accès token reçoit du formulaire encodé (RFC 6749).
    app.addContentTypeParser("application/x-www-form-urlencoded", { parseAs: "string", bodyLimit: 16 * 1024 }, (_request, body, done) => {
      done(null, Object.fromEntries(new URLSearchParams(body as string)));
    });

    const requireSession = async (request: FastifyRequest, reply: FastifyReply) => {
      if (!request.user) await app.authenticate(request, reply);
    };
    const noStore = async (_request: FastifyRequest, reply: FastifyReply) => {
      reply.header("Cache-Control", "no-store").header("Pragma", "no-cache");
    };

    const protectedResource = async () => ({
      resource: urls.resource,
      authorization_servers: [urls.issuer],
      scopes_supported: [...OAUTH_SCOPES],
      bearer_methods_supported: ["header"],
      resource_name: "OtaBill",
      resource_documentation: `${urls.issuer}/reglages`,
    });
    app.get("/.well-known/oauth-protected-resource", protectedResource);
    app.get("/.well-known/oauth-protected-resource/mcp", protectedResource);

    const authorizationServer = async () => ({
      issuer: urls.issuer,
      authorization_endpoint: urls.authorizationEndpoint,
      token_endpoint: urls.tokenEndpoint,
      registration_endpoint: urls.registrationEndpoint,
      revocation_endpoint: urls.revocationEndpoint,
      scopes_supported: [...OAUTH_SCOPES],
      response_types_supported: ["code"],
      response_modes_supported: ["query"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      token_endpoint_auth_methods_supported: ["none"],
      revocation_endpoint_auth_methods_supported: ["none"],
      code_challenge_methods_supported: ["S256"],
      client_id_metadata_document_supported: true,
      authorization_response_iss_parameter_supported: true,
      service_documentation: `${urls.issuer}/reglages`,
    });
    app.get("/.well-known/oauth-authorization-server", authorizationServer);

    app.post("/api/oauth/register", { ...limit(10), onSend: noStore }, async (request, reply) => {
      try {
        return reply.code(201).send(await registerClient(app.prisma, request.body));
      } catch (error) {
        return sendOAuthError(reply, error);
      }
    });

    app.post("/api/oauth/token", { ...limit(60), onSend: noStore }, async (request, reply) => {
      const body = request.body && typeof request.body === "object" ? request.body as Record<string, unknown> : {};
      try {
        if (body.grant_type === "authorization_code") return await exchangeAuthorizationCode(app.prisma, body);
        if (body.grant_type === "refresh_token") return await refreshAccessToken(app.prisma, body);
        throw new OAuthError("unsupported_grant_type", "Supported grant types: authorization_code, refresh_token");
      } catch (error) {
        return sendOAuthError(reply, error);
      }
    });

    app.post("/api/oauth/revoke", { ...limit(60), onSend: noStore }, async (request, reply) => {
      const body = request.body && typeof request.body === "object" ? request.body as Record<string, unknown> : {};
      await revokeToken(app.prisma, body.token);
      // RFC 7009 : 200 même si le jeton est inconnu.
      return reply.code(200).send({});
    });

    // Écran de consentement : la SPA (/oauth/authorize) demande d'abord ce
    // qu'elle doit afficher, puis envoie la décision de l'utilisateur.
    // Pour un client décrit par un document, cette route fait lire au serveur
    // une adresse fournie par l'appelant (audit de décembre 2026, IA-05) :
    // limite par minute, quota de lectures par compte tenu en base, et un
    // échec est mémorisé dix minutes par adresse.
    const metadataGuard = (userId: string) => ({
      allowFetch: () => {
        const now = new Date();
        return takeUsage(app.prisma, { userId, kind: "oauth_metadata", period: shortPeriod(now, CLIENT_METADATA_QUOTA.windowMs) }, CLIENT_METADATA_QUOTA.max);
      },
    });

    app.get("/api/oauth/authorize", { ...limit(60), preHandler: requireSession }, async (request) => {
      const check = await checkAuthorizeRequest(app.prisma, authorizeParams(request.query), frontendUrl, metadataGuard(request.user.userId));
      if (check.outcome !== "ok") return check;
      const destination = redirectTarget(check.redirectUri);
      return {
        outcome: "ok",
        // Le nom est déclaré par l'application elle-même : jamais vérifié.
        client: { name: check.client.name, uri: check.client.clientUri },
        // Ce que l'utilisateur doit pouvoir vérifier : où part l'autorisation.
        redirectTarget: destination?.target ?? "",
        redirectLocal: Boolean(destination?.local),
        redirectApp: Boolean(destination?.app),
        scopes: check.scopes,
      };
    });

    app.post<{ Body: { approve?: unknown; params?: unknown; scopes?: unknown } }>(
      "/api/oauth/authorize",
      { ...limit(30), preHandler: requireSession },
      async (request, reply) => {
        const body = request.body ?? {};
        if (typeof body.approve !== "boolean") return reply.code(400).send({ error: "Décision manquante." });
        return decideAuthorizeRequest(app.prisma, authorizeParams(body.params), { approve: body.approve, userId: request.user.userId, scopes: body.scopes }, frontendUrl, metadataGuard(request.user.userId));
      },
    );

    app.get("/api/oauth/grants", { preHandler: requireSession }, async (request) => listGrants(app.prisma, request.user.userId));

    app.delete<{ Params: { id: string } }>("/api/oauth/grants/:id", { preHandler: requireSession }, async (request, reply) => {
      const revoked = await revokeGrant(app.prisma, { id: request.params.id, userId: request.user.userId });
      if (!revoked) return reply.code(404).send({ error: "Connexion introuvable." });
      return reply.code(204).send();
    });
  };
}

export const oauthRoutes = makeOAuthRoutes();
