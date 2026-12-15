import cors, { type FastifyCorsOptions } from "@fastify/cors";
import Fastify from "fastify";
import { config } from "./config.js";
import { prismaPlugin } from "./plugins/prisma.js";
import { authRoutes } from "./routes/auth.js";
import { registerRoutes } from "./routes/index.js";
import { mcpRoutes } from "./routes/mcp.js";
import { OAUTH_PUBLIC_API_PATHS, oauthRoutes } from "./routes/oauth.js";
import { createAuthenticate } from "./utils/authenticate.js";
import { isAllowedRequestOrigin, isStateChangingMethod } from "./utils/originGuard.js";
import { createPdfRateLimiter } from "./utils/pdfRateLimit.js";
import { buildLoggerOptions, handleRequestError, requestIdFromRequest, setRequestIdHeader } from "./utils/requestContext.js";
import { setSensitiveResponseHeaders } from "./utils/sensitiveHeaders.js";
import { isInternalAddress, trustInternalProxyHop } from "./utils/trustedProxy.js";
import { RuntimeMetrics } from "./services/runtimeMetrics.js";
import { checkDatabaseReadiness } from "./services/readiness.js";

function parseCorsOrigin(origin: string): string | string[] | boolean {
  if (origin === "*") return true;
  if (origin.includes(",")) return origin.split(",").map((o) => o.trim());
  return origin;
}

// Connexion MCP : ces routes sont appelées par des clients tiers, parfois
// depuis un navigateur, sans cookie de session. Elles portent leur propre
// autorisation (PKCE, jeton d'accès) et acceptent donc toute origine, sans
// identifiants ; le reste de l'API garde l'origine configurée.
export function isTokenAuthenticatedPath(url: string) {
  const path = url.split("?")[0];
  return path === "/mcp" || path.startsWith("/.well-known/oauth-")
    || OAUTH_PUBLIC_API_PATHS.includes(path);
}

function positiveNumber(value: number, fallback: number) {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function isPdfRequest(method: string, url: string) {
  const path = url.split("?")[0];
  if (method === "GET") return /^\/api\/(devis|factures)\/[^/]+\/pdf$/.test(path);
  if (method === "POST") return /^\/api\/(devis|factures)\/preview-pdf$/.test(path);
  return false;
}

export function buildApp() {
  const app = Fastify({
    genReqId: requestIdFromRequest,
    logger: buildLoggerOptions(config.nodeEnv),
    // request.ip / request.protocol viennent des en-têtes posés par Nginx,
    // et seulement de lui : un saut, depuis le réseau interne. Voir
    // utils/trustedProxy.ts — ne jamais revenir à `true`, qui laisse le
    // visiteur choisir l'adresse sur laquelle porte la limite de débit.
    trustProxy: trustInternalProxyHop,
  });
  const runtimeMetrics = new RuntimeMetrics();

  app.setErrorHandler(handleRequestError);
  app.addHook("onRequest", setRequestIdHeader);
  app.addHook("onRequest", setSensitiveResponseHeaders);
  app.addHook("onRequest", async (request) => { runtimeMetrics.onRequest(request); });
  app.addHook("onResponse", async (request, reply) => { runtimeMetrics.onResponse(request, reply); });

  app.addHook("onRequest", async (request, reply) => {
    if (!request.url.startsWith("/api/") || !isStateChangingMethod(request.method)) return;
    if (isTokenAuthenticatedPath(request.url)) return;

    const allowed = isAllowedRequestOrigin(request.headers.origin, config.corsOrigin, {
      host: request.headers.host,
      forwardedProto: request.headers["x-forwarded-proto"],
      protocol: (request as any).protocol,
    });

    if (!allowed) {
      request.log.warn({ origin: request.headers.origin }, "Rejected state-changing request from unexpected origin");
      return reply.code(403).send({ error: "Origine de requête refusée." });
    }
  });

  const rateLimitPdfRequest = createPdfRateLimiter({
    max: positiveNumber(config.pdfRateLimitMax, 30),
    windowMs: positiveNumber(config.pdfRateLimitWindowMs, 60000),
  });

  app.register(cors, () => (request: { url?: string }, callback: (error: Error | null, options?: FastifyCorsOptions) => void) => {
    if (isTokenAuthenticatedPath(request.url ?? "")) {
      callback(null, { origin: "*", credentials: false, exposedHeaders: ["X-Request-Id", "WWW-Authenticate"] });
      return;
    }
    callback(null, {
      origin: parseCorsOrigin(config.corsOrigin),
      credentials: true,
      exposedHeaders: ["X-Request-Id"],
    });
  });

  app.decorate("authenticate", createAuthenticate(app));

  app.register(prismaPlugin);

  app.register(authRoutes, { prefix: "/api/auth" });

  app.addHook("onRequest", async (request, reply) => {
    const url = request.url;
    // Routes hors session : santé, auth, webhooks provider (signature/jeton) et
    // pages publiques de documents (token public). Elles portent leur propre
    // autorisation — ne jamais les passer par l'auth de session.
    if (
      url === "/health" ||
      url.startsWith("/api/auth/") ||
      url.startsWith("/api/webhooks/") ||
      url.startsWith("/api/public/") ||
      isTokenAuthenticatedPath(url)
    ) {
      return;
    }
    if (url.startsWith("/api/")) {
      await app.authenticate(request, reply);
      if (reply.sent) return;
      if (isPdfRequest(request.method, url) && rateLimitPdfRequest(request, reply)) {
        return;
      }
    }
  });

  app.register(registerRoutes);
  app.register(oauthRoutes);
  app.register(mcpRoutes);

  // Le détail (version, durée de fonctionnement, état des dépendances, nombre
  // de migrations) n'est donné qu'aux appels venus du serveur lui-même ou du
  // réseau interne. Depuis Internet, /health et /ready ne répondent que par
  // leur statut : assez pour une sonde de disponibilité, rien pour un curieux
  // (audit de décembre 2026, SEC-10).
  app.get("/health", async (request) => (isInternalAddress(request.ip)
    ? { status: "ok", version: config.appVersion, uptimeSeconds: Math.floor(process.uptime()) }
    : { status: "ok" }));

  app.get("/metrics", async (_request, reply) => reply
    .type("text/plain; version=0.0.4; charset=utf-8")
    .send(runtimeMetrics.render()));

  app.get("/ready", async (request, reply) => {
    const checks: Record<string, string | number> = {
      database: "error",
      migrations: "error",
      pdf: "error",
      email: config.emailProviderConfigured ? "configured" : "development-console",
    };
    const database = await checkDatabaseReadiness(app.prisma);
    checks.database = database.database;
    checks.migrations = database.migrations;
    checks.expectedMigrations = database.expectedMigrations;
    checks.appliedMigrations = database.appliedMigrations;
    checks.missingMigrations = database.missingMigrations.length;
    checks.failedMigrations = database.failedMigrations.length;

    async function probePdf(url: string) {
      try {
        const response = await fetch(`${url}/health`, {
          signal: AbortSignal.timeout(Math.ceil(Math.min(config.pdfServiceTimeoutMs, 3000))),
          redirect: "error",
        });
        await response.body?.cancel();
        return response.ok ? "ok" : `http-${response.status}`;
      } catch {
        return "error";
      }
    }
    const [primary, backup] = await Promise.all([
      probePdf(config.pdfServiceUrl),
      config.pdfBackupUrl ? probePdf(config.pdfBackupUrl) : undefined,
    ]);
    checks.pdf = primary;
    if (backup) checks.pdfBackup = backup;
    const ready = checks.database === "ok" && checks.migrations === "ok" && (primary === "ok" || backup === "ok")
      && (config.nodeEnv !== "production" || checks.email === "configured");
    const status = ready ? "ready" : "not-ready";
    return reply.code(ready ? 200 : 503).send(isInternalAddress(request.ip) ? { status, checks } : { status });
  });

  return app;
}
