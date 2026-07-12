import type { FastifyPluginAsync } from "fastify";
import { clientRoutes } from "./clients.js";
import { devisRoutes } from "./devis.js";
import { factureRoutes } from "./factures.js";
import { serviceRoutes } from "./services.js";
import { documentSettingsRoutes } from "./documentSettings.js";
import { toolRoutes } from "./tools.js";
import { aiRoutes } from "./ai.js";
import { searchRoutes } from "./search.js";
import { adminRoutes } from "./admin.js";
import { companyRegistryRoutes } from "./companyRegistry.js";
import { vatRatesRoutes } from "./vatRates.js";
import { webhookRoutes } from "./webhooks.js";
import { publicRoutes } from "./public.js";
import { dashboardRoutes } from "./dashboard.js";

export const registerRoutes: FastifyPluginAsync = async (app) => {
  // Webhooks provider : auth propre (signature/jeton), hors session.
  await app.register(webhookRoutes, { prefix: "/api/webhooks" });
  // Pages publiques : autorisation par token public uniquement, hors session.
  await app.register(publicRoutes, { prefix: "/api/public" });
  await app.register(clientRoutes, { prefix: "/api/clients" });
  await app.register(devisRoutes, { prefix: "/api/devis" });
  await app.register(factureRoutes, { prefix: "/api/factures" });
  await app.register(serviceRoutes, { prefix: "/api/services" });
  await app.register(documentSettingsRoutes, { prefix: "/api/settings" });
  await app.register(toolRoutes, { prefix: "/api/tools" });
  await app.register(aiRoutes, { prefix: "/api/ai" });
  await app.register(searchRoutes, { prefix: "/api/search" });
  await app.register(adminRoutes, { prefix: "/api/admin" });
  await app.register(companyRegistryRoutes, { prefix: "/api/company-registry" });
  await app.register(vatRatesRoutes, { prefix: "/api/vat-rates" });
  await app.register(dashboardRoutes, { prefix: "/api/dashboard" });
};
