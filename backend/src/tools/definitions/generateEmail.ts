import type { Tool } from "../types.js";
import { moneyToNumber } from "../../utils/serialization.js";

export const generateEmail: Tool = {
  definition: {
    name: "generate_email",
    description:
      "Génère un email professionnel (relance, envoi, remerciement) lié à un devis ou une facture. Retourne sujet et corps prêts à envoyer, pour validation avant envoi.",
    category: "communication",
    permissions: ["read"],
    params: [
      { name: "type", type: "string", description: "Type d'email", required: true, enum: ["reminder", "send", "followup", "thanks"] },
      { name: "documentId", type: "string", description: "ID du document concerné", required: true },
      { name: "documentType", type: "string", description: "Type de document", required: true, enum: ["devis", "facture"] },
      { name: "tone", type: "string", description: "Ton de l'email", required: false, enum: ["formal", "friendly", "firm"], default: "friendly" },
    ],
    output: {
      type: "object",
      description: "Email généré prêt à être envoyé",
      properties: {
        to: { type: "string", description: "Adresse email du destinataire" },
        subject: { type: "string", description: "Objet de l'email" },
        body: { type: "string", description: "Corps de l'email (texte)" },
      },
    },
    examples: [
      {
        title: "Relance facture impayée",
        input: { type: "reminder", documentId: "cl123", documentType: "facture", tone: "friendly" },
        output: {
          to: "contact@acme.fr",
          subject: "Relance — Facture F-2026-0005",
          body: "Bonjour,\n\nSauf erreur de ma part, la facture F-2026-0005 d'un montant de 2 500 € reste en attente de règlement.\n\nPourriez-vous me confirmer sa bonne réception ?\n\nBien cordialement",
        },
      },
      {
        title: "Envoi de devis",
        input: { type: "send", documentId: "cl456", documentType: "devis", tone: "formal" },
        output: {
          to: "direction@omega.fr",
          subject: "Devis D-2026-0012 — Refonte site web",
          body: "Madame, Monsieur,\n\nVeuillez trouver ci-joint notre devis D-2026-0012 pour la prestation convenue.\n\nNous restons à votre disposition pour tout complément d'information.\n\nCordialement",
        },
      },
    ],
  },

  handler: async (input, context) => {
    const { userId, prisma } = context;
    const docType = input.documentType as string;
    const docId = input.documentId as string;

    let doc: any = null;
    let client: any = null;

    if (docType === "devis") {
      doc = await prisma.devis.findFirst({
        where: { id: docId, userId },
        include: { client: true, lines: { select: { label: true } } },
      });
    } else {
      doc = await prisma.facture.findFirst({
        where: { id: docId, userId },
        include: { client: true, lines: { select: { label: true } } },
      });
    }

    if (!doc) {
      return { success: false, data: null, requiresConfirmation: false, error: "Document introuvable" };
    }

    client = doc.client;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, company: true, email: true },
    });

    return {
      success: true,
      requiresConfirmation: false,
      requiresAI: true,
      data: {
        emailType: input.type,
        tone: input.tone || "friendly",
        document: {
          type: docType,
          number: doc.number,
          amount: moneyToNumber(doc.amount),
          status: doc.status,
          date: doc.date,
          lineLabels: doc.lines.map((l: any) => l.label),
        },
        client: {
          name: client.name,
          email: client.email,
          contact: client.contact,
        },
        sender: {
          name: user?.name,
          company: user?.company,
          email: user?.email,
        },
        to: client.email || null,
        subject: null,
        body: null,
      },
    };
  },
};
