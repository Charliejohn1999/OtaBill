import type { Tool } from "../types.js";
import { moneyToNumber, serializeLine } from "../../utils/serialization.js";

export const createInvoiceFromQuote: Tool = {
  definition: {
    name: "create_invoice_from_quote",
    description:
      "Convertit un devis accepté en facture. Vérifie que le devis existe, qu'il est accepté, et qu'il n'a pas déjà été converti. Retourne un aperçu de la facture pour validation.",
    category: "invoices",
    permissions: ["write"],
    params: [
      { name: "quoteId", type: "string", description: "ID du devis à convertir", required: true },
    ],
    output: {
      type: "object",
      description: "Aperçu de la facture à créer depuis le devis",
      properties: {
        sourceQuote: { type: "object", description: "Devis source {number, amount}" },
        client: { type: "object", description: "Client {id, name}" },
        lines: { type: "array", description: "Lignes reprises du devis" },
        total: { type: "number", description: "Montant total" },
      },
    },
    examples: [
      {
        title: "Convertir un devis accepté",
        input: { quoteId: "clxyz123" },
        output: {
          sourceQuote: { id: "clxyz123", number: "D-2026-0003" },
          client: { id: "clabc456", name: "Studio Omega" },
          lines: [
            { label: "Développement web", description: "Site complet", quantity: 1, unitPrice: 3000 },
          ],
          total: 3000,
          payment: "Paiement à réception par virement.",
          legal: "TVA non applicable, art. 293 B du CGI.",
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
        facture: true,
      },
    });

    if (!devis) {
      return { success: false, data: null, requiresConfirmation: false, error: "Devis introuvable" };
    }

    if (devis.status !== "accepté") {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: `Le devis ${devis.number} a le statut "${devis.status}" — seuls les devis acceptés peuvent être convertis`,
      };
    }

    if (devis.facture) {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: `Le devis ${devis.number} a déjà été converti en facture ${devis.facture.number}`,
      };
    }

    const amount = moneyToNumber(devis.amount) ?? 0;
    const lines = devis.lines.map(serializeLine);

    return {
      success: true,
      requiresConfirmation: true,
      confirmationMessage: `Créer une facture de ${amount.toLocaleString("fr-FR")} € depuis le devis ${devis.number} (${devis.client.name}) ?`,
      data: {
        sourceQuote: { id: devis.id, number: devis.number },
        client: { id: devis.client.id, name: devis.client.name },
        lines,
        total: amount,
        payment: devis.payment,
        legal: devis.legal,
      },
      pendingAction: {
        tool: "create_invoice_from_quote",
        payload: {
          clientId: devis.client.id,
          devisId: devis.id,
          amount,
          status: "impayé",
          date: new Date().toLocaleDateString("fr-FR"),
          due: "À réception",
          payment: devis.payment,
          legal: devis.legal,
          lines: lines.map((l: any) => ({
            label: l.label,
            description: l.description || "",
            quantity: l.quantity,
            unitPrice: l.unitPrice,
          })),
        },
      },
    };
  },
};
