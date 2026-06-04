import type { FastifyPluginAsync } from "fastify";
import { clientRoutes } from "./clients.js";
import { devisRoutes } from "./devis.js";
import { factureRoutes } from "./factures.js";
import { templateLineRoutes } from "./templateLines.js";
import { templateRoutes } from "./templates.js";

export const registerRoutes: FastifyPluginAsync = async (app) => {
  await app.register(clientRoutes, { prefix: "/api/clients" });
  await app.register(templateRoutes, { prefix: "/api/templates" });
  await app.register(templateLineRoutes, { prefix: "/api/template-lines" });
  await app.register(devisRoutes, { prefix: "/api/devis" });
  await app.register(factureRoutes, { prefix: "/api/factures" });
};
