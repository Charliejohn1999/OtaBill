import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import Fastify from "fastify";
import { config } from "./config.js";
import { prismaPlugin } from "./plugins/prisma.js";
import { authRoutes } from "./routes/auth.js";
import { registerRoutes } from "./routes/index.js";
import { isAllowedRequestOrigin, isStateChangingMethod } from "./utils/originGuard.js";
import { buildLoggerOptions, handleRequestError, requestIdFromRequest, setRequestIdHeader } from "./utils/requestContext.js";
import { readSessionCookie } from "./utils/sessionCookie.js";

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

  app.setErrorHandler(handleRequestError);
  app.addHook("onRequest", setRequestIdHeader);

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

  app.register(jwt, {
    secret: config.jwtSecret,
    sign: { expiresIn: "7d" },
  });

  app.decorate("authenticate", async function (request: any, reply: any) {
    try {
      const sessionToken = readSessionCookie(request.headers.cookie);
      if (!sessionToken) throw new Error("Missing session cookie");

      request.user = await app.jwt.verify(sessionToken);
    } catch (error) {
      request.log.warn(
        {
          errorName: error instanceof Error ? error.name : "UnknownAuthError",
          hasAuthorization: Boolean(request.headers.authorization),
          hasSessionCookie: Boolean(readSessionCookie(request.headers.cookie)),
        },
        "Authentication failed",
      );
      return reply.code(401).send({ error: "Non authentifié." });
    }
  });

  app.register(prismaPlugin);

  app.register(authRoutes, { prefix: "/api/auth" });

  app.addHook("onRequest", async (request, reply) => {
    const url = request.url;
    if (url === "/health" || url.startsWith("/api/auth/")) {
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

  app.get("/health", async () => ({ status: "ok" }));

  return app;
}
