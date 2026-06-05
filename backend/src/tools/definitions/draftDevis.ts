import { z } from "zod";
import type { Tool } from "../types.js";
import { chatWithOllama } from "../../services/ollama.js";

const moneyNumber = z.coerce.number().finite();

const draftDevisSchema = z.object({
  title: z.string().trim().min(1, "Le titre est obligatoire").max(160),
  summary: z.string().trim().min(1, "Le résumé est obligatoire").max(700),
  lines: z.array(z.object({
    label: z.string().trim().min(1, "Chaque ligne doit avoir un libellé").max(140),
    description: z.string().trim().optional().default(""),
    quantity: moneyNumber.gt(0, "La quantité doit être strictement positive"),
    unitPrice: moneyNumber.min(0, "Le prix unitaire doit être positif ou nul"),
  })).min(1, "Le brouillon doit contenir au moins une ligne").max(8, "Le brouillon ne peut pas dépasser 8 lignes"),
  paymentTerms: z.string().trim().optional().default(""),
  legalMentions: z.string().trim().optional().default(""),
}).strict();

type DraftDevis = z.infer<typeof draftDevisSchema>;

function findJsonObject(text: string) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Réponse IA vide.");

  try {
    return JSON.parse(trimmed);
  } catch {
    // Hermes est normalement contraint en JSON, mais on nettoie les réponses avec texte autour.
  }

  const start = trimmed.indexOf("{");
  if (start === -1) throw new Error("Aucun JSON trouvé dans la réponse IA.");

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < trimmed.length; i += 1) {
    const char = trimmed[i];

    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\") {
      escaped = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;

    if (depth === 0) {
      return JSON.parse(trimmed.slice(start, i + 1));
    }
  }

  throw new Error("JSON incomplet dans la réponse IA.");
}

function formatZodError(error: z.ZodError) {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "draft"} : ${issue.message}`)
    .join("; ");
}

function normalizeDraft(draft: DraftDevis) {
  const lines = draft.lines.map((line) => ({
    label: line.label,
    description: line.description || "",
    quantity: line.quantity,
    unitPrice: line.unitPrice,
  }));
  const total = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);

  return {
    title: draft.title,
    summary: draft.summary,
    lines,
    total,
    paymentTerms: draft.paymentTerms || "",
    legalMentions: draft.legalMentions || "",
  };
}

const SYSTEM_PROMPT = `Tu es l'assistant devis d'OtaBill pour un freelance web/dev.
Ta seule tâche est de transformer une demande utilisateur en brouillon de devis.
Tu ne crées rien en base, tu n'exécutes aucune action, tu ne fais pas de facture.
Réponds uniquement avec un objet JSON valide, sans markdown, sans commentaire, sans texte autour.
Structure obligatoire :
{
  "title": "string",
  "summary": "string",
  "lines": [
    { "label": "string", "description": "string", "quantity": number, "unitPrice": number }
  ],
  "paymentTerms": "string",
  "legalMentions": "string"
}
Règles : maximum 8 lignes, quantity > 0, unitPrice >= 0, label obligatoire, description peut être vide.
Utilise des intitulés concrets, courts et professionnels. Les montants sont en euros HT.`;

export const draftDevis: Tool = {
  definition: {
    name: "draft_devis",
    description:
      "Génère avec Ollama/Hermes 3 un brouillon de devis structuré en JSON strict. Ne crée jamais de devis en base.",
    category: "quotes",
    permissions: ["read"],
    params: [
      { name: "description", type: "string", description: "Demande libre décrivant la mission à deviser", required: true },
    ],
    output: {
      type: "object",
      description: "Brouillon de devis validé côté backend, prêt à préremplir l'éditeur",
      properties: {
        title: { type: "string", description: "Titre du brouillon" },
        summary: { type: "string", description: "Résumé court de la proposition" },
        lines: { type: "array", description: "Lignes [{label, description, quantity, unitPrice}]" },
        total: { type: "number", description: "Total estimé HT" },
        paymentTerms: { type: "string", description: "Conditions de paiement proposées" },
        legalMentions: { type: "string", description: "Mentions légales proposées" },
      },
    },
    examples: [
      {
        title: "Brouillon de site vitrine",
        input: { description: "Site vitrine 5 pages responsive avec formulaire de contact" },
        output: {
          title: "Site vitrine responsive",
          summary: "Création d'un site vitrine clair avec formulaire de contact.",
          lines: [
            { label: "Conception UX/UI", description: "Structure, maquettes et direction graphique", quantity: 1, unitPrice: 700 },
            { label: "Développement du site", description: "Intégration responsive de 5 pages", quantity: 1, unitPrice: 1800 },
          ],
          total: 2500,
          paymentTerms: "30% à la commande, solde à la livraison.",
          legalMentions: "TVA non applicable, art. 293 B du CGI.",
        },
      },
    ],
  },

  handler: async (input, context) => {
    const description = String(input.description || "").trim();
    if (description.length < 10) {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: "Décrivez la mission en au moins quelques mots.",
      };
    }

    const user = await context.prisma.user.findUnique({
      where: { id: context.userId },
      select: { paymentTerms: true, legalMentions: true },
    });

    const userPrompt = [
      "Demande utilisateur :",
      description,
      "",
      "Valeurs par défaut si utiles :",
      `paymentTerms: ${user?.paymentTerms || "Paiement à réception par virement."}`,
      `legalMentions: ${user?.legalMentions || "TVA non applicable, art. 293 B du CGI."}`,
    ].join("\n");

    const content = await chatWithOllama([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ]);

    let raw: unknown;
    try {
      raw = findJsonObject(content);
    } catch (error) {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: error instanceof Error ? error.message : "Réponse IA impossible à parser.",
      };
    }

    const parsed = draftDevisSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: `Brouillon IA invalide : ${formatZodError(parsed.error)}`,
      };
    }

    const draft = normalizeDraft(parsed.data);
    return {
      success: true,
      requiresConfirmation: true,
      confirmationMessage: "Utiliser ce brouillon pour préremplir un devis ?",
      data: draft,
      pendingAction: {
        tool: "draft_devis",
        payload: draft,
      },
    };
  },
};
