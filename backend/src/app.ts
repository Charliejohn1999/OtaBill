import cors from "@fastify/cors";
import Fastify from "fastify";
import { config } from "./config.js";
import { prismaPlugin } from "./plugins/prisma.js";
import { registerRoutes } from "./routes/index.js";

export function buildApp() {
  const app = Fastify({
    logger: config.nodeEnv !== "test",
  });

  app.register(cors, {
    origin: config.corsOrigin === "*" ? true : config.corsOrigin,
  });

  app.register(prismaPlugin);
  app.register(registerRoutes);

  app.get("/health", async () => ({ status: "ok" }));

  return app;
}
