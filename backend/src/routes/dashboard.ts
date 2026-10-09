import type { FastifyPluginAsync } from "fastify";
import { computeDashboardSummary } from "../services/dashboardSummary.js";

export const dashboardRoutes: FastifyPluginAsync = async (app) => {
  app.get("/summary", async (request) => computeDashboardSummary(app.prisma, request.user.userId));
};
