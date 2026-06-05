import type { Tool } from "../types.js";
import { moneyToNumber } from "../../utils/serialization.js";

export const searchDocuments: Tool = {
  definition: {
    name: "search_documents",
    description:
      "Recherche des devis et factures par texte, type, statut ou période. Retourne les documents correspondants avec client et montant.",
    category: "documents",
    permissions: ["read"],
    params: [
      { name: "query", type: "string", description: "Texte libre (numéro, nom client, libellé ligne)", required: false },
      { name: "type", type: "string", description: "Type de document", required: false, enum: ["devis", "facture", "all"] },
      { name: "status", type: "string", description: "Filtrer par statut (brouillon, envoyé, accepté, payé, impayé…)", required: false },
      { name: "dateFrom", type: "string", description: "Date de début (format ISO ou français)", required: false },
      { name: "dateTo", type: "string", description: "Date de fin", required: false },
      { name: "limit", type: "number", description: "Nombre max de résultats", required: false, default: 10 },
    ],
    output: {
      type: "object",
      description: "Documents correspondants",
      properties: {
        documents: { type: "array", description: "[{type, id, number, client, amount, status, date}]" },
        total: { type: "number", description: "Nombre de résultats" },
      },
    },
    examples: [
      {
        title: "Factures impayées",
        input: { type: "facture", status: "impayé" },
        output: {
          documents: [
            { type: "facture", id: "cl123", number: "F-2026-0005", client: "Acme Corp", amount: 2500, status: "impayé", date: "15 mai 2026" },
          ],
          total: 1,
        },
      },
      {
        title: "Recherche par nom client",
        input: { query: "omega", type: "all" },
        output: {
          documents: [
            { type: "devis", id: "cl456", number: "D-2026-0012", client: "Studio Omega", amount: 3200, status: "envoyé", date: "02 juin 2026" },
          ],
          total: 1,
        },
      },
    ],
  },

  handler: async (input, context) => {
    const { userId, prisma } = context;
    const type = (input.type as string) || "all";
    const limit = Math.min((input.limit as number) || 10, 50);
    const query = input.query as string | undefined;
    const status = input.status as string | undefined;

    const textFilter = query
      ? {
          OR: [
            { number: { contains: query, mode: "insensitive" as const } },
            { client: { name: { contains: query, mode: "insensitive" as const } } },
            { lines: { some: { label: { contains: query, mode: "insensitive" as const } } } },
          ],
        }
      : {};

    const statusFilter = status ? { status: { equals: status, mode: "insensitive" as const } } : {};

    const results: Array<Record<string, unknown>> = [];

    if (type === "all" || type === "devis") {
      const devisList = await prisma.devis.findMany({
        where: { userId, ...textFilter, ...statusFilter },
        include: { client: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: limit,
      });
      for (const d of devisList) {
        results.push({
          type: "devis",
          id: d.id,
          number: d.number,
          client: d.client.name,
          amount: moneyToNumber(d.amount),
          status: d.status,
          date: d.date,
        });
      }
    }

    if (type === "all" || type === "facture") {
      const factureList = await prisma.facture.findMany({
        where: { userId, ...textFilter, ...statusFilter },
        include: { client: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: limit,
      });
      for (const f of factureList) {
        results.push({
          type: "facture",
          id: f.id,
          number: f.number,
          client: f.client.name,
          amount: moneyToNumber(f.amount),
          status: f.status,
          date: f.date,
        });
      }
    }

    results.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    return {
      success: true,
      requiresConfirmation: false,
      data: {
        documents: results.slice(0, limit),
        total: results.length,
      },
    };
  },
};
