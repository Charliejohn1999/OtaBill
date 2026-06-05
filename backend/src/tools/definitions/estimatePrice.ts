import type { Tool } from "../types.js";
import { moneyToNumber } from "../../utils/serialization.js";

export const estimatePrice: Tool = {
  definition: {
    name: "estimate_price",
    description:
      "Estime un tarif pour une prestation décrite en langage naturel. Utilise l'historique des devis/factures de l'utilisateur comme référence, puis complète par IA.",
    category: "quotes",
    permissions: ["read"],
    params: [
      { name: "description", type: "string", description: "Description de la prestation à estimer", required: true },
      { name: "category", type: "string", description: "Catégorie de prestation", required: false, enum: ["website", "design", "consulting", "maintenance", "development", "other"] },
    ],
    output: {
      type: "object",
      description: "Estimation tarifaire avec fourchette et historique",
      properties: {
        estimate: { type: "object", description: "{min, max, recommended, currency}" },
        reasoning: { type: "string", description: "Explication de l'estimation (généré par IA)" },
        historicalRef: { type: "array", description: "Devis/factures similaires de l'historique [{number, amount, date}]" },
      },
    },
    examples: [
      {
        title: "Estimer le prix d'un site vitrine",
        input: { description: "Site vitrine 5 pages WordPress avec formulaire", category: "website" },
        output: {
          estimate: { min: 1500, max: 3500, recommended: 2200, currency: "EUR" },
          reasoning: "Basé sur 3 devis similaires dans votre historique, fourchette entre 1 500 € et 3 200 €. Recommandation ajustée pour un site 5 pages standard.",
          historicalRef: [
            { number: "D-2025-0008", amount: 2500, date: "15 mars 2025" },
            { number: "D-2025-0014", amount: 1800, date: "22 juin 2025" },
          ],
        },
      },
    ],
  },

  handler: async (input, context) => {
    const { userId, prisma } = context;

    const [recentDevis, recentFactures] = await Promise.all([
      prisma.devis.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { number: true, amount: true, date: true, lines: { select: { label: true, unitPrice: true } } },
      }),
      prisma.facture.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { number: true, amount: true, date: true, lines: { select: { label: true, unitPrice: true } } },
      }),
    ]);

    const history = [
      ...recentDevis.map((d: any) => ({
        type: "devis" as const,
        number: d.number,
        amount: moneyToNumber(d.amount),
        date: d.date,
        lineLabels: d.lines.map((l: any) => l.label),
      })),
      ...recentFactures.map((f: any) => ({
        type: "facture" as const,
        number: f.number,
        amount: moneyToNumber(f.amount),
        date: f.date,
        lineLabels: f.lines.map((l: any) => l.label),
      })),
    ];

    return {
      success: true,
      requiresConfirmation: false,
      requiresAI: true,
      data: {
        description: input.description,
        category: input.category || null,
        history,
        estimate: null,
        reasoning: null,
      },
    };
  },
};
