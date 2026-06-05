import type { Tool } from "../types.js";
import { moneyToNumber, serializeLine } from "../../utils/serialization.js";

export const generatePdf: Tool = {
  definition: {
    name: "generate_pdf",
    description:
      "Prépare toutes les données nécessaires à la génération PDF d'un devis ou d'une facture. Retourne la structure complète (document, client, lignes, paramètres PDF, profil utilisateur).",
    category: "documents",
    permissions: ["read"],
    params: [
      { name: "documentId", type: "string", description: "ID du document", required: true },
      { name: "documentType", type: "string", description: "Type de document", required: true, enum: ["devis", "facture"] },
    ],
    output: {
      type: "object",
      description: "Données complètes pour la génération PDF",
      properties: {
        document: { type: "object", description: "Document avec numéro, date, statut, lignes, conditions" },
        client: { type: "object", description: "Informations client complètes" },
        sender: { type: "object", description: "Informations émetteur (profil utilisateur)" },
        pdfSettings: { type: "object", description: "Paramètres de mise en forme PDF" },
      },
    },
    examples: [
      {
        title: "PDF d'une facture",
        input: { documentId: "cl123", documentType: "facture" },
        output: {
          document: {
            type: "facture",
            number: "F-2026-0005",
            date: "15 mai 2026",
            status: "impayé",
            amount: 2500,
            lines: [{ label: "Développement web", quantity: 1, unitPrice: 2500 }],
            payment: "Paiement à réception par virement.",
            legal: "TVA non applicable, art. 293 B du CGI.",
          },
          client: { name: "Acme Corp", email: "contact@acme.fr", city: "Paris" },
          sender: { name: "Jean Dupont", company: "JD Studio", email: "jean@jd.fr" },
          pdfSettings: { showDocumentTitle: true, showFooter: true },
        },
      },
    ],
  },

  handler: async (input, context) => {
    const { userId, prisma } = context;
    const docType = input.documentType as string;
    const docId = input.documentId as string;

    const includeRelations = {
      client: true,
      lines: { orderBy: { id: "asc" as const } },
    };

    let doc: any = null;

    if (docType === "devis") {
      doc = await prisma.devis.findFirst({
        where: { id: docId, userId },
        include: includeRelations,
      });
    } else {
      doc = await prisma.facture.findFirst({
        where: { id: docId, userId },
        include: {
          ...includeRelations,
          devis: { select: { number: true } },
        },
      });
    }

    if (!doc) {
      return { success: false, data: null, requiresConfirmation: false, error: "Document introuvable" };
    }

    const [user, docSettings] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          name: true, company: true, email: true, phone: true,
          address: true, postalCode: true, city: true, country: true,
          siret: true, vatNumber: true, iban: true, bic: true, bankName: true,
        },
      }),
      prisma.documentSettings.findUnique({ where: { userId } }),
    ]);

    return {
      success: true,
      requiresConfirmation: false,
      data: {
        document: {
          type: docType,
          id: doc.id,
          number: doc.number,
          date: doc.date,
          status: doc.status,
          amount: moneyToNumber(doc.amount),
          lines: doc.lines.map(serializeLine),
          payment: doc.payment,
          legal: doc.legal,
          pdfSettings: doc.pdfSettings || null,
          ...(docType === "facture" ? {
            due: doc.due,
            dueDate: doc.dueDate,
            paidAt: doc.paidAt,
            paymentMethod: doc.paymentMethod,
            sourceQuote: doc.devis?.number || null,
          } : {}),
        },
        client: {
          name: doc.client.name,
          contact: doc.client.contact,
          email: doc.client.email,
          phone: doc.client.phone,
          city: doc.client.city,
        },
        sender: user,
        documentSettings: docSettings,
      },
    };
  },
};
