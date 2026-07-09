import type { FastifyPluginAsync } from "fastify";
import { notFound, prismaError } from "../utils/http.js";
import { UNIT_CODES } from "../domain/units.js";

type IdParams = { id: string };

type ListQuery = {
  hidden?: string;
  favorite?: string;
  search?: string;
  sort?: string;
  limit?: string;
};

function serialize(s: any) {
  return {
    ...s,
    lastPrice: Number(s.lastPrice),
    minPrice: Number(s.minPrice),
    maxPrice: Number(s.maxPrice),
    averagePrice: Number(s.averagePrice),
  };
}

export const serviceRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Querystring: ListQuery }>("/", async (request) => {
    const userId = request.user.userId;
    const { hidden, favorite, search, sort, limit } = request.query as ListQuery;

    const where: any = { userId };

    if (hidden === "true") {
      where.hidden = true;
    } else if (hidden !== "all") {
      where.hidden = false;
    }
    if (favorite === "true") {
      where.favorite = true;
    }
    if (search) {
      where.OR = [
        { label: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    let orderBy: any;
    switch (sort) {
      case "recent": orderBy = [{ lastUsedAt: "desc" }]; break;
      case "alpha": orderBy = [{ label: "asc" }]; break;
      case "price": orderBy = [{ lastPrice: "desc" }]; break;
      default: orderBy = [{ favorite: "desc" }, { usageCount: "desc" }, { lastUsedAt: "desc" }];
    }

    const suggestions = await app.prisma.lineSuggestion.findMany({
      where,
      orderBy,
      take: limit ? parseInt(limit, 10) : 100,
    });

    return suggestions.map(serialize);
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const userId = request.user.userId;
    const suggestion = await app.prisma.lineSuggestion.findFirst({
      where: { id: request.params.id, userId },
    });
    return suggestion ? serialize(suggestion) : notFound(reply, "Suggestion");
  });

  app.patch<{ Params: IdParams }>("/:id/favorite", async (request, reply) => {
    const userId = request.user.userId;
    try {
      const existing = await app.prisma.lineSuggestion.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Suggestion");
      const updated = await app.prisma.lineSuggestion.update({
        where: { id: request.params.id },
        data: { favorite: !existing.favorite },
      });
      return serialize(updated);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.patch<{ Params: IdParams }>("/:id/hide", async (request, reply) => {
    const userId = request.user.userId;
    try {
      const existing = await app.prisma.lineSuggestion.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Suggestion");
      const updated = await app.prisma.lineSuggestion.update({
        where: { id: request.params.id },
        data: { hidden: !existing.hidden },
      });
      return serialize(updated);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    const userId = request.user.userId;
    try {
      const count = await app.prisma.lineSuggestion.deleteMany({
        where: { id: request.params.id, userId },
      });
      if (count.count === 0) return notFound(reply, "Suggestion");
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  // Called internally after devis/facture save to memorize lines
  app.post("/memorize", {
    schema: {
      body: {
        type: "object",
        required: ["lines"],
        additionalProperties: false,
        properties: {
          lines: {
            type: "array",
            items: {
              type: "object",
              required: ["label", "unitPrice"],
              additionalProperties: false,
              properties: {
                label: { type: "string", minLength: 1 },
                description: { type: ["string", "null"] },
                unitPrice: { type: "number", minimum: 0 },
                unit: { type: ["string", "null"], enum: [...UNIT_CODES, null] },
              },
            },
          },
        },
      },
    },
  }, async (request) => {
    const userId = request.user.userId;
    const { lines } = request.body as { lines: Array<{ label: string; description?: string | null; unitPrice: number; unit?: string | null }> };

    const results = [];
    for (const line of lines) {
      if (!line.label.trim() || line.unitPrice <= 0) continue;

      const normalizedLabel = line.label.trim();
      const existing = await app.prisma.lineSuggestion.findUnique({
        where: { userId_label: { userId, label: normalizedLabel } },
      });

      if (existing) {
        const history = (existing.priceHistory as number[]) || [];
        const newHistory = [...history, line.unitPrice].slice(-20);
        const newCount = existing.usageCount + 1;
        const sum = newHistory.reduce((a, b) => a + b, 0);

        const updated = await app.prisma.lineSuggestion.update({
          where: { id: existing.id },
          data: {
            description: line.description ?? existing.description,
            unit: line.unit ?? existing.unit,
            usageCount: newCount,
            lastUsedAt: new Date(),
            lastPrice: line.unitPrice,
            minPrice: Math.min(Number(existing.minPrice), line.unitPrice),
            maxPrice: Math.max(Number(existing.maxPrice), line.unitPrice),
            averagePrice: sum / newHistory.length,
            priceHistory: newHistory,
          },
        });
        results.push(serialize(updated));
      } else {
        const created = await app.prisma.lineSuggestion.create({
          data: {
            label: normalizedLabel,
            description: line.description ?? null,
            unit: line.unit ?? null,
            usageCount: 1,
            lastUsedAt: new Date(),
            lastPrice: line.unitPrice,
            minPrice: line.unitPrice,
            maxPrice: line.unitPrice,
            averagePrice: line.unitPrice,
            priceHistory: [line.unitPrice],
            userId,
          },
        });
        results.push(serialize(created));
      }
    }

    return { memorized: results.length };
  });
};
