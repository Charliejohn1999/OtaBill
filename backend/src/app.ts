import cors from "@fastify/cors";
import Fastify from "fastify";
import { config } from "./config.js";
import { prismaPlugin } from "./plugins/prisma.js";
import { authRoutes } from "./routes/auth.js";
import { registerRoutes } from "./routes/index.js";
import { createAuthenticate } from "./utils/authenticate.js";
import { isAllowedRequestOrigin, isStateChangingMethod } from "./utils/originGuard.js";
import { buildLoggerOptions, handleRequestError, requestIdFromRequest, setRequestIdHeader } from "./utils/requestContext.js";
import { setSensitiveResponseHeaders } from "./utils/sensitiveHeaders.js";
import { RuntimeMetrics } from "./services/runtimeMetrics.js";
import { checkDatabaseReadiness } from "./services/readiness.js";

function parseCorsOrigin(origin: string): string | string[] | boolean {
  if (origin === "*") return true;
  if (origin.includes(",")) return origin.split(",").map((o) => o.trim());
  return origin;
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
    // Derive request.ip / request.protocol from the nginx proxy headers
    // (X-Forwarded-For, X-Forwarded-Proto) so rate limiting keys on the real
    // client instead of the proxy container address.
    trustProxy: true,
  });
  const pdfRateBuckets = new Map<string, { count: number; resetAt: number }>();
  const runtimeMetrics = new RuntimeMetrics();

  app.setErrorHandler(handleRequestError);
  app.addHook("onRequest", setRequestIdHeader);
  app.addHook("onRequest", setSensitiveResponseHeaders);
  app.addHook("onRequest", async (request) => { runtimeMetrics.onRequest(request); });
  app.addHook("onResponse", async (request, reply) => { runtimeMetrics.onResponse(request, reply); });

  app.addHook("onRequest", async (request, reply) => {
    if (!request.url.startsWith("/api/") || !isStateChangingMethod(request.method)) return;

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

  function rateLimitPdfRequest(request: any, reply: any) {
    const max = positiveNumber(config.pdfRateLimitMax, 30);
    const windowMs = positiveNumber(config.pdfRateLimitWindowMs, 60000);
    const now = Date.now();
    // Évite qu'un identifiant/IP vu une seule fois reste à vie dans le process.
    if (pdfRateBuckets.size > 0) {
      for (const [bucketKey, bucket] of pdfRateBuckets) {
        if (bucket.resetAt <= now) pdfRateBuckets.delete(bucketKey);
      }
    }
    const key = request.user?.userId || request.ip;
    const current = pdfRateBuckets.get(key);

    if (!current || current.resetAt <= now) {
      pdfRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return false;
    }

    if (current.count >= max) {
      const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      request.log.warn({ keySource: request.user?.userId ? "user" : "ip", max, windowMs, retryAfter }, "PDF rate limit exceeded");
      reply.header("Retry-After", String(retryAfter));
      reply.code(429).send({ error: "Trop de demandes PDF. Réessaie dans un instant." });
      return true;
    }

    current.count += 1;
    return false;
  }

  app.register(cors, {
    origin: parseCorsOrigin(config.corsOrigin),
    credentials: true,
    exposedHeaders: ["X-Request-Id"],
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
      url.startsWith("/api/public/")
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

  app.get("/health", async () => ({
    status: "ok",
    version: config.appVersion,
    uptimeSeconds: Math.floor(process.uptime()),
  }));

  app.get("/metrics", async (_request, reply) => reply
    .type("text/plain; version=0.0.4; charset=utf-8")
    .send(runtimeMetrics.render()));

  app.get("/ready", async (_request, reply) => {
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

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(config.pdfServiceTimeoutMs, 3000));
    try {
      const response = await fetch(`${config.pdfServiceUrl}/health`, { signal: controller.signal });
      checks.pdf = response.ok ? "ok" : `http-${response.status}`;
    } catch {
      checks.pdf = "error";
    } finally {
      clearTimeout(timer);
    }

    const ready = checks.database === "ok" && checks.migrations === "ok" && checks.pdf === "ok"
      && (config.nodeEnv !== "production" || checks.email === "configured");
    return reply.code(ready ? 200 : 503).send({ status: ready ? "ready" : "not-ready", checks });
  });

  return app;
}
