import type { Tool } from "../types.js";
import { serializeDevis } from "../../utils/serialization.js";

export const createQuote: Tool = {
  definition: {
    name: "create_quote",
    description:
      "Prépare un devis structuré à partir d'une description ou de lignes explicites. Retourne un aperçu complet pour validation avant création réelle.",
    category: "quotes",
    permissions: ["write"],
    params: [
      { name: "clientId", type: "string", description: "ID du client existant", required: false },
      { name: "clientName", type: "string", description: "Nom du client (recherche automatique si pas d'ID)", required: false },
      { name: "description", type: "string", description: "Description libre de la prestation", required: true },
      { name: "lines", type: "array", description: "Lignes de prestation pré-définies [{label, description?, quantity, unitPrice}]", required: false },
      { name: "payment", type: "string", description: "Conditions de paiement", required: false },
      { name: "legal", type: "string", description: "Mentions légales", required: false },
    ],
    output: {
      type: "object",
      description: "Aperçu du devis prêt à être créé",
      properties: {
        client: { type: "object", description: "Client associé {id, name}" },
        lines: { type: "array", description: "Lignes de prestation [{label, description, quantity, unitPrice}]" },
        total: { type: "number", description: "Montant total HT" },
        payment: { type: "string", description: "Conditions de paiement" },
        legal: { type: "string", description: "Mentions légales" },
      },
    },
    examples: [
      {
        title: "Devis avec lignes explicites",
        input: {
          clientName: "Acme Corp",
          description: "Site vitrine 5 pages responsive",
          lines: [
            { label: "Maquettes UI/UX", quantity: 1, unitPrice: 800 },
            { label: "Développement front-end", quantity: 1, unitPrice: 1500 },
            { label: "Mise en ligne", quantity: 1, unitPrice: 200 },
          ],
        },
        output: {
          client: { id: "clxyz123", name: "Acme Corp" },
          lines: [
            { label: "Maquettes UI/UX", description: "", quantity: 1, unitPrice: 800 },
            { label: "Développement front-end", description: "", quantity: 1, unitPrice: 1500 },
            { label: "Mise en ligne", description: "", quantity: 1, unitPrice: 200 },
          ],
          total: 2500,
          payment: "Paiement à réception par virement.",
          legal: "TVA non applicable, art. 293 B du CGI.",
        },
      },
      {
        title: "Devis depuis description libre (nécessite IA)",
        input: {
          clientId: "clxyz123",
          description: "Refonte complète du site WordPress, 8 pages, avec blog et espace membre",
        },
        output: {
          requiresAI: true,
          context: {
            client: { id: "clxyz123", name: "Acme Corp" },
            description: "Refonte complète du site WordPress, 8 pages, avec blog et espace membre",
            userDefaults: { payment: "30% à la commande, solde à la livraison" },
          },
        },
      },
    ],
  },

  handler: async (input, context) => {
    const { userId, prisma } = context;

    let client = null;
    if (input.clientId) {
      client = await prisma.client.findFirst({
        where: { id: input.clientId as string, userId },
      });
    } else if (input.clientName) {
      client = await prisma.client.findFirst({
        where: {
          userId,
          name: { contains: input.clientName as string, mode: "insensitive" },
        },
      });
    }

    if (!client) {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: client === null && (input.clientId || input.clientName)
          ? "Client introuvable"
          : "Aucun client spécifié",
      };
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { paymentTerms: true, legalMentions: true },
    });

    const lines = input.lines as Array<{ label: string; description?: string; quantity: number; unitPrice: number }> | undefined;

    if (!lines || lines.length === 0) {
      return {
        success: true,
        requiresConfirmation: false,
        requiresAI: true,
        data: {
          context: {
            client: { id: client.id, name: client.name },
            description: input.description,
            userDefaults: {
              payment: user?.paymentTerms || "Paiement à réception par virement.",
              legal: user?.legalMentions || "TVA non applicable, art. 293 B du CGI.",
            },
          },
        },
      };
    }

    const total = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);

    return {
      success: true,
      requiresConfirmation: true,
      confirmationMessage: `Créer un devis de ${total.toLocaleString("fr-FR")} € pour ${client.name} ?`,
      data: {
        client: { id: client.id, name: client.name },
        lines: lines.map((l) => ({
          label: l.label,
          description: l.description || "",
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
        total,
        payment: (input.payment as string) || user?.paymentTerms || "Paiement à réception par virement.",
        legal: (input.legal as string) || user?.legalMentions || "TVA non applicable, art. 293 B du CGI.",
      },
      pendingAction: {
        tool: "create_quote",
        payload: {
          clientId: client.id,
          amount: total,
          status: "brouillon",
          payment: (input.payment as string) || user?.paymentTerms || "Paiement à réception par virement.",
          legal: (input.legal as string) || user?.legalMentions || "TVA non applicable, art. 293 B du CGI.",
          lines: lines.map((l) => ({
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
