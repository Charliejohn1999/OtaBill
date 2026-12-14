import rateLimit from "@fastify/rate-limit";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { config } from "../config.js";
import { authenticateAccessToken, OAUTH_SCOPES, oauthUrls, setGrantAppsUi, type AccessContext } from "../services/oauth.js";
import type { Mailer } from "../services/mailer.js";
import type { McpContext } from "../services/mcp/server.js";
import { handleMcpMessage, MCP_PROTOCOL_VERSIONS } from "../services/mcp/server.js";

// Point d'accès MCP (transport « Streamable HTTP », mode sans état) :
// POST /mcp avec un jeton d'accès OAuth. Chaque requête reçoit une réponse
// JSON ; le serveur n'ouvre aucun flux et n'émet aucune requête vers le client.

type McpRouteOptions = {
  enabled?: boolean; frontendUrl?: string; rateLimitMax?: number;
  // Remplaçables dans les tests d'intégration.
  mailer?: Mailer; renderQuotePdf?: McpContext["renderQuotePdf"]; renderInvoicePdf?: McpContext["renderInvoicePdf"];
};

declare module "fastify" {
  interface FastifyRequest {
    mcpAccess?: AccessContext;
  }
}

function bearerToken(request: FastifyRequest) {
  const header = request.headers.authorization;
  const match = typeof header === "string" ? header.match(/^Bearer +([A-Za-z0-9._~+/-]+=*)$/i) : null;
  return match ? match[1] : null;
}

export function makeMcpRoutes(options: McpRouteOptions = {}): FastifyPluginAsync {
  return async (app) => {
    if (!(options.enabled ?? config.mcpEnabled)) return;
    const frontendUrl = options.frontendUrl ?? config.frontendUrl;
    const urls = oauthUrls(frontendUrl);

    // RFC 9728 : la réponse 401 indique au client où découvrir l'autorisation.
    const challenge = (reply: FastifyReply, invalidToken: boolean) => reply
      .code(401)
      .header("WWW-Authenticate", [
        `Bearer resource_metadata="${urls.resourceMetadata}"`,
        `scope="${OAUTH_SCOPES.join(" ")}"`,
        ...(invalidToken ? ['error="invalid_token"', 'error_description="The access token is invalid or expired"'] : []),
      ].join(", "))
      .send({ error: invalidToken ? "invalid_token" : "unauthorized" });

    app.addHook("onRequest", async (request, reply) => {
      reply.header("Cache-Control", "no-store");
      if (request.method !== "POST") return;
      const token = bearerToken(request);
      if (!token) return challenge(reply, Boolean(request.headers.authorization));
      const access = await authenticateAccessToken(app.prisma, token);
      if (!access) return challenge(reply, true);
      request.mcpAccess = access;
    });

    // Limite par autorisation (donc par tenant et par client), après l'auth.
    await app.register(rateLimit, {
      hook: "preHandler",
      max: options.rateLimitMax ?? config.mcpRateLimitMax,
      timeWindow: "1 minute",
      keyGenerator: (request) => request.mcpAccess?.grantId ?? request.ip,
    });

    app.post("/mcp", { bodyLimit: 256 * 1024 }, async (request, reply) => {
      const access = request.mcpAccess!;
      const version = request.headers["mcp-protocol-version"];
      if (typeof version === "string" && !(MCP_PROTOCOL_VERSIONS as readonly string[]).includes(version)) {
        return reply.code(400).send({ jsonrpc: "2.0", id: null, error: { code: -32600, message: `Unsupported MCP-Protocol-Version. Supported: ${MCP_PROTOCOL_VERSIONS.join(", ")}` } });
      }
      const response = await handleMcpMessage(request.body, {
        prisma: app.prisma,
        userId: access.userId,
        scopes: access.scopes,
        clientName: access.clientName,
        frontendUrl,
        serverVersion: config.appVersion,
        grantId: access.grantId,
        appsUi: access.appsUi,
        onAppsUi: (declared) => setGrantAppsUi(app.prisma, access.grantId, declared),
        mailer: options.mailer,
        renderQuotePdf: options.renderQuotePdf,
        renderInvoicePdf: options.renderInvoicePdf,
        log: request.log,
      });
      const method = (request.body as { method?: unknown } | null)?.method;
      const tool = method === "tools/call" ? (request.body as { params?: { name?: unknown } }).params?.name : undefined;
      // Journal d'usage : jamais d'arguments ni de résultats.
      request.log.info({ userId: access.userId, grantId: access.grantId, mcpMethod: typeof method === "string" ? method.slice(0, 60) : undefined, mcpTool: typeof tool === "string" ? tool.slice(0, 60) : undefined }, "MCP request");
      if (!response) return reply.code(202).send();
      return reply.type("application/json").send(response);
    });

    // Pas de flux serveur -> client ni de session à fermer.
    const notAllowed = async (_request: FastifyRequest, reply: FastifyReply) => reply
      .code(405)
      .header("Allow", "POST")
      .send({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Method not allowed" } });
    app.get("/mcp", notAllowed);
    app.delete("/mcp", notAllowed);
  };
}

export const mcpRoutes = makeMcpRoutes();
