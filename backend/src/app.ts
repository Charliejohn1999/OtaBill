import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import Fastify from "fastify";
import { config } from "./config.js";
import { prismaPlugin } from "./plugins/prisma.js";
import { authRoutes } from "./routes/auth.js";
import { registerRoutes } from "./routes/index.js";
import { createSessionCookie, readSessionCookie } from "./utils/sessionCookie.js";

function parseCorsOrigin(origin: string): string | string[] | boolean {
  if (origin === "*") return true;
  if (origin.includes(",")) return origin.split(",").map((o) => o.trim());
  return origin;
}

function bearerToken(authorization: unknown) {
  if (typeof authorization !== "string") return null;
  const [scheme, token] = authorization.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token;
}

export function buildApp() {
  const app = Fastify({
    logger: config.nodeEnv !== "test",
  });

  app.register(cors, {
    origin: parseCorsOrigin(config.corsOrigin),
    credentials: true,
  });

  app.register(jwt, {
    secret: config.jwtSecret,
    sign: { expiresIn: "7d" },
  });

  app.decorate("authenticate", async function (request: any, reply: any) {
    try {
      const sessionToken = readSessionCookie(request.headers.cookie);
      if (sessionToken) {
        request.user = await app.jwt.verify(sessionToken);
        return;
      }

      const legacyToken = bearerToken(request.headers.authorization);
      await request.jwtVerify();
      if (legacyToken) reply.header("Set-Cookie", createSessionCookie(legacyToken));
    } catch {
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
    }
  });

  app.register(registerRoutes);

  app.get("/health", async () => ({ status: "ok" }));

  return app;
}
