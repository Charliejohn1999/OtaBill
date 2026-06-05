import type { Tool } from "../types.js";
import { moneyToNumber, serializeLine } from "../../utils/serialization.js";

export const improveQuote: Tool = {
  definition: {
    name: "improve_quote",
    description:
      "Analyse un devis existant et propose des améliorations : reformulation des intitulés, découpage des lignes, ajustement tarifaire, ajout de prestations complémentaires.",
    category: "quotes",
    permissions: ["read"],
    params: [
      { name: "quoteId", type: "string", description: "ID du devis à analyser", required: true },
      { name: "focus", type: "string", description: "Axe d'amélioration prioritaire", required: false, enum: ["wording", "pricing", "structure", "upsell"] },
    ],
    output: {
      type: "object",
      description: "Devis actuel + suggestions d'amélioration (généré par IA)",
      properties: {
        currentQuote: { type: "object", description: "Données du devis actuel" },
        client: { type: "object", description: "Client associé" },
        suggestions: { type: "array", description: "Liste de suggestions [{type, description, before?, after?}]" },
      },
    },
    examples: [
      {
        title: "Améliorer la formulation d'un devis",
        input: { quoteId: "clxyz123", focus: "wording" },
        output: {
          currentQuote: {
            number: "D-2026-0012",
            lines: [{ label: "Dev site", quantity: 1, unitPrice: 2000 }],
            total: 2000,
          },
          suggestions: [
            {
              type: "wording",
              description: "Le libellé 'Dev site' est trop vague — reformuler pour valoriser la prestation.",
              before: "Dev site",
              after: "Développement site vitrine responsive (5 pages)",
            },
          ],
        },
      },
    ],
  },

  handler: async (input, context) => {
    const { userId, prisma } = context;

    const devis = await prisma.devis.findFirst({
      where: { id: input.quoteId as string, userId },
      include: {
        client: true,
        lines: { orderBy: { id: "asc" } },
      },
    });

    if (!devis) {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: "Devis introuvable",
      };
    }

    return {
      success: true,
      requiresConfirmation: false,
      requiresAI: true,
      data: {
        currentQuote: {
          id: devis.id,
          number: devis.number,
          status: devis.status,
          amount: moneyToNumber(devis.amount),
          date: devis.date,
          payment: devis.payment,
          legal: devis.legal,
          lines: devis.lines.map(serializeLine),
        },
        client: {
          id: devis.client.id,
          name: devis.client.name,
          type: devis.client.type,
          city: devis.client.city,
        },
        focus: input.focus || null,
        suggestions: [],
      },
    };
  },
};
