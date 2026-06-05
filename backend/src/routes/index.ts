import type { FastifyPluginAsync } from "fastify";
import { clientRoutes } from "./clients.js";
import { devisRoutes } from "./devis.js";
import { factureRoutes } from "./factures.js";

export const registerRoutes: FastifyPluginAsync = async (app) => {
  await app.register(clientRoutes, { prefix: "/api/clients" });
  await app.register(devisRoutes, { prefix: "/api/devis" });
  await app.register(factureRoutes, { prefix: "/api/factures" });
};
