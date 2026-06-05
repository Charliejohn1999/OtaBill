import { z } from "zod";
import type { Tool } from "../types.js";
import { chatWithOllama } from "../../services/ollama.js";

const EXPECTED_FORMAT = `{
  "title": "string",
  "summary": "string",
  "lines": [
    {
      "label": "string",
      "description": "string",
      "quantity": number,
      "unitPrice": number
    }
  ],
  "paymentTerms": "string",
  "legalMentions": "string"
}`;

const ALLOWED_TOP_LEVEL_FIELDS = "title, summary, lines, paymentTerms, legalMentions";
const FORBIDDEN_FIELDS = "client, project, timeline, delivery, additionalInfo";
const moneyNumber = z.coerce.number().finite();

const draftLineSchema = z.object({
  label: z.string().trim().min(1, "Chaque ligne doit avoir un libellé").max(140),
  description: z.string().trim().optional().default(""),
  quantity: moneyNumber.gt(0, "La quantité doit être strictement positive"),
  unitPrice: moneyNumber.min(0, "Le prix unitaire doit être positif ou nul"),
}).strict();

const draftDevisSchema = z.object({
  title: z.string().trim().min(1, "Le titre est obligatoire").max(160),
  summary: z.string().trim().min(1, "Le résumé est obligatoire").max(700),
  lines: z.array(draftLineSchema)
    .min(1, "Le brouillon doit contenir au moins une ligne")
    .max(8, "Le brouillon ne peut pas dépasser 8 lignes"),
  paymentTerms: z.string().trim(),
  legalMentions: z.string().trim(),
}).strict();

type DraftDevis = z.infer<typeof draftDevisSchema>;

function findJsonObject(text: string) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Réponse IA vide.");

  try {
    return JSON.parse(trimmed);
  } catch {
    // Une seule tentative de réparation : extraire le premier objet JSON valide.
  }

  const start = trimmed.indexOf("{");
  if (start === -1) throw new Error("Aucun objet JSON trouvé dans la réponse IA.");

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

function expectedFormatError(reason: string) {
  return `${reason} Format attendu strictement : ${EXPECTED_FORMAT}. Champs top-level autorisés uniquement : ${ALLOWED_TOP_LEVEL_FIELDS}. Champs interdits : ${FORBIDDEN_FIELDS}.`;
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

function extractBudget(description: string) {
  const budgetRegexes = [
    /(?:budget|prix|tarif|montant|à|a|pour)\s*(?:environ|autour de|de)?\s*(\d[\d\s.,]*)\s*(?:€|eur|euros)\b/i,
    /(\d[\d\s.,]*)\s*(?:€|eur|euros)\b/i,
  ];

  for (const regex of budgetRegexes) {
    const match = description.match(regex);
    if (!match?.[1]) continue;
    const normalized = match[1].replace(/\s/g, "").replace(",", ".");
    const value = Number(normalized);
    if (Number.isFinite(value) && value > 0) return value;
  }

  return null;
}

function budgetError(total: number, budget: number) {
  const tolerance = Math.max(100, budget * 0.12);
  if (Math.abs(total - budget) <= tolerance) return null;
  return expectedFormatError(
    `Le total des lignes (${total.toLocaleString("fr-FR")} €) doit être proche du budget demandé (${budget.toLocaleString("fr-FR")} €).`,
  );
}

const SYSTEM_PROMPT = `Tu es l'assistant devis d'OtaBill pour un freelance web/dev.
Ta seule tâche est de transformer une demande utilisateur en brouillon de devis OtaBill.
Tu ne crées rien en base, tu n'exécutes aucune action, tu ne fais pas de facture.

RÉPONSE OBLIGATOIRE :
- Réponds uniquement avec un objet JSON valide.
- Pas de markdown.
- Pas de bloc de code.
- Pas de \`\`\`json.
- Pas de texte avant ou après le JSON.
- Aucun champ supplémentaire.
- Les seuls champs top-level autorisés sont exactement : title, summary, lines, paymentTerms, legalMentions.
- Dans chaque ligne, les seuls champs autorisés sont exactement : label, description, quantity, unitPrice.
- N'ajoute jamais les champs suivants : client, project, timeline, delivery, additionalInfo.

Structure obligatoire exacte :
${EXPECTED_FORMAT}

Règles métier :
- lines doit contenir entre 1 et 8 lignes.
- label est obligatoire.
- description peut être courte mais doit exister comme string.
- quantity doit être > 0.
- unitPrice doit être >= 0.
- Les montants sont en euros HT.
- paymentTerms et legalMentions doivent toujours être présents comme strings, même vides.
- Si un budget est donné, répartis les lignes pour que la somme quantity * unitPrice totalise environ ce budget.
- Si le budget est 3500 €, le total des lignes doit être proche de 3500 €.
- Si aucun budget n'est donné, propose une estimation réaliste.`;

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
        input: { description: "Site WordPress vitrine à 3500 € avec SEO et formulaire" },
        output: {
          title: "Site WordPress vitrine",
          summary: "Création d'un site WordPress vitrine avec SEO et formulaire de contact.",
          lines: [
            { label: "Cadrage et arborescence", description: "Définition des pages et parcours", quantity: 1, unitPrice: 450 },
            { label: "Design et intégration WordPress", description: "Thème responsive et mise en page", quantity: 1, unitPrice: 1700 },
            { label: "SEO de base", description: "Balises, structure et optimisation initiale", quantity: 1, unitPrice: 650 },
            { label: "Formulaire et mise en ligne", description: "Configuration du formulaire et déploiement", quantity: 1, unitPrice: 700 },
          ],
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

    const requestedBudget = extractBudget(description);
    const user = await context.prisma.user.findUnique({
      where: { id: context.userId },
      select: { paymentTerms: true, legalMentions: true },
    });

    const userPrompt = [
      "Demande utilisateur :",
      description,
      "",
      requestedBudget
        ? `Budget détecté : ${requestedBudget} €. Le total des lignes quantity * unitPrice doit être proche de ${requestedBudget} €.`
        : "Aucun budget explicite détecté. Propose une estimation réaliste.",
      "",
      "Rappel : retourne uniquement le JSON au format OtaBill strict, sans champs supplémentaires.",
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
        error: expectedFormatError(error instanceof Error ? error.message : "Réponse IA impossible à parser."),
      };
    }

    const parsed = draftDevisSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: expectedFormatError(`Brouillon IA invalide : ${formatZodError(parsed.error)}.`),
      };
    }

    const draft = normalizeDraft(parsed.data);
    if (requestedBudget) {
      const invalidBudget = budgetError(draft.total, requestedBudget);
      if (invalidBudget) {
        return {
          success: false,
          data: null,
          requiresConfirmation: false,
          error: invalidBudget,
        };
      }
    }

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
