import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import Fastify from "fastify";
import { config } from "./config.js";
import { prismaPlugin } from "./plugins/prisma.js";
import { authRoutes } from "./routes/auth.js";
import { publicRoutes } from "./routes/public.js";
import { registerRoutes } from "./routes/index.js";

function parseCorsOrigin(origin: string): string | string[] | boolean {
  if (origin === "*") return true;
  if (origin.includes(",")) return origin.split(",").map((o) => o.trim());
  return origin;
}

export function buildApp() {
  const app = Fastify({
    logger: config.nodeEnv !== "test",
  });

  app.register(cors, {
    origin: parseCorsOrigin(config.corsOrigin),
  });

  app.addHook("onSend", async (_request, reply) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "no-referrer");
    reply.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  });

  app.register(jwt, {
    secret: config.jwtSecret,
    sign: { expiresIn: "7d" },
  });

  app.decorate("authenticate", async function (request: any, reply: any) {
    try {
      await request.jwtVerify();
    } catch {
      reply.code(401).send({ error: "Non authentifié." });
    }
  });

  app.register(prismaPlugin);

  app.register(authRoutes, { prefix: "/api/auth" });
  app.register(publicRoutes, { prefix: "/api/public" });

  app.addHook("onRequest", async (request, reply) => {
    const url = request.url;
    if (url === "/health" || url.startsWith("/api/auth/") || url.startsWith("/api/public/")) {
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
