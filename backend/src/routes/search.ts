import type { FastifyPluginAsync } from "fastify";
import { parseStatus } from "../domain/status.js";
import { serializeDevis, serializeFacture } from "../utils/serialization.js";
import { deliverySelection } from "../domain/deliveryIssue.js";

export const searchRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", {
    schema: {
      querystring: {
        type: "object",
        required: ["q"],
        properties: {
          q: { type: "string", minLength: 2 },
        },
      },
    },
  }, async (request) => {
    const { userId } = request.user;
    const q = (request.query as { q: string }).q.trim();
    // Les statuts sont des enums en base : une recherche "payée" ou "impayé"
    // matche via la normalisation du domaine, plus par LIKE.
    const devisStatusMatch = parseStatus("devis", q);
    const factureStatusMatch = parseStatus("facture", q);

    const clients = await app.prisma.client.findMany({
      where: {
        userId,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { city: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 5,
      orderBy: { createdAt: "desc" },
    });

    const clientIds = clients.map((c) => c.id);

    const devis = await app.prisma.devis.findMany({
      where: {
        userId,
        OR: [
          { number: { contains: q, mode: "insensitive" } },
          ...(devisStatusMatch ? [{ status: devisStatusMatch }] : []),
          { client: { name: { contains: q, mode: "insensitive" } } },
          { client: { email: { contains: q, mode: "insensitive" } } },
          ...(clientIds.length > 0 ? [{ clientId: { in: clientIds } }] : []),
        ],
      },
      include: { client: true, lines: { orderBy: { id: "asc" as const } }, facture: { select: { id: true, number: true, status: true } }, ...deliverySelection },
      take: 8,
      orderBy: { createdAt: "desc" },
    });

    const factures = await app.prisma.facture.findMany({
      where: {
        userId,
        OR: [
          { number: { contains: q, mode: "insensitive" } },
          ...(factureStatusMatch ? [{ status: factureStatusMatch }] : []),
          { client: { name: { contains: q, mode: "insensitive" } } },
          { client: { email: { contains: q, mode: "insensitive" } } },
          ...(clientIds.length > 0 ? [{ clientId: { in: clientIds } }] : []),
        ],
      },
      include: {
        client: true,
        lines: { orderBy: { id: "asc" as const } },
        ...deliverySelection,
        devis: { include: { lines: { orderBy: { id: "asc" as const } } } },
      },
      take: 8,
      orderBy: { createdAt: "desc" },
    });

    return {
      clients,
      devis: devis.map(serializeDevis),
      factures: factures.map((f) => ({
        ...serializeFacture(f),
        devis: f.devis ? serializeDevis(f.devis) : null,
      })),
    };
  });
};
