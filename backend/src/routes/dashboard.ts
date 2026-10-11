import type { FastifyPluginAsync } from "fastify";
import { computeDashboardSummary } from "../services/dashboardSummary.js";

export const dashboardRoutes: FastifyPluginAsync = async (app) => {
  app.get("/summary", async (request) => {
    const userId = request.user.userId;
    const primary = await computeDashboardSummary(app.prisma, userId);
    const [quotes, invoices] = await Promise.all([
      app.prisma.devis.findMany({ where: { userId }, distinct: ["currency"], select: { currency: true } }),
      app.prisma.facture.findMany({ where: { userId }, distinct: ["currency"], select: { currency: true } }),
    ]);
    const currencies = [...new Set([primary.currency, ...quotes.map((r) => r.currency), ...invoices.map((r) => r.currency)])];
    const summaries = await Promise.all(currencies.map((currency) => currency === primary.currency ? primary : computeDashboardSummary(app.prisma, userId, currency)));
    return { ...primary, byCurrency: Object.fromEntries(summaries.map((s) => [s.currency, s])) };
  });
};
