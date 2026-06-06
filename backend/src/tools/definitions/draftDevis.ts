import { z } from "zod";
import type { Tool } from "../types.js";
import { chatWithOllama } from "../../services/ollama.js";

const EXPECTED_FORMAT = `{
  "intent": "draft_devis",
  "client": {
    "name": "string",
    "email": "string optional",
    "phone": "string optional",
    "city": "string optional"
  },
  "quote": {
    "title": "string",
    "summary": "string",
    "lines": [
      {
        "label": "string",
        "description": "string",
        "quantity": number,
        "unitPrice": number,
        "priceSource": "explicit | estimated"
      }
    ],
    "paymentTerms": "string",
    "legalMentions": "string"
  },
  "detectedBudget": number optional,
  "warnings": ["string"]
}`;

const moneyNumber = z.coerce.number().finite();

const clientSchema = z.object({
  name: z.string().trim().optional().default(""),
  email: z.string().trim().optional().default(""),
  phone: z.string().trim().optional().default(""),
  city: z.string().trim().optional().default(""),
}).strict();

const draftLineSchema = z.object({
  label: z.string().trim().min(1, "Chaque ligne doit avoir un libellé").max(140),
  description: z.string().trim().optional().default(""),
  quantity: moneyNumber.gt(0, "La quantité doit être strictement positive"),
  unitPrice: moneyNumber.min(0, "Le prix unitaire doit être positif ou nul"),
  priceSource: z.enum(["explicit", "estimated"]).default("estimated"),
}).strict();

const quoteSchema = z.object({
  title: z.string().trim().min(1, "Le titre est obligatoire").max(160),
  summary: z.string().trim().min(1, "Le résumé est obligatoire").max(700),
  lines: z.array(draftLineSchema)
    .min(1, "Le brouillon doit contenir au moins une ligne")
    .max(8, "Le brouillon ne peut pas dépasser 8 lignes"),
  total: moneyNumber.min(0, "Le total doit être positif ou nul"),
  paymentTerms: z.string().trim().optional().default(""),
  legalMentions: z.string().trim().optional().default(""),
}).strict();

const briefSchema = z.object({
  intent: z.literal("draft_devis"),
  client: clientSchema,
  quote: quoteSchema,
  detectedBudget: moneyNumber.gt(0).optional(),
  warnings: z.array(z.string().trim()).optional().default([]),
}).strict();

type BriefDraft = z.infer<typeof briefSchema>;
type BriefLine = z.infer<typeof draftLineSchema>;

type ExplicitPrice = {
  label: string;
  unitPrice: number;
  monthly: boolean;
};

type MoneyOccurrence = {
  amount: number;
  monthly: boolean;
  end: number;
};

type UserDefaults = {
  paymentTerms?: string | null;
  legalMentions?: string | null;
};

class BriefNormalizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BriefNormalizationError";
  }
}

const GENERIC_BRIEF_ERROR = "Je n’ai pas réussi à structurer ce brief. Essaie de préciser les prestations et les prix.";

function isDev() {
  return process.env.NODE_ENV !== "production";
}

function logDev(label: string, value: unknown) {
  if (!isDev()) return;
  console.debug(`[ai:draft_devis] ${label}`, value);
}

export function findJsonObject(text: string) {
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

function parseMoney(value: string) {
  const normalized = value.replace(/\s/g, "").replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function parsePositiveMoney(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "string" ? parseMoney(value) : Number(value);
  return parsed !== null && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseNonNegativeMoney(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "string" ? parseMoney(value) : Number(value);
  return parsed !== null && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function stringOrEmpty(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function nonEmptyString(value: unknown, fallback: string) {
  const text = stringOrEmpty(value);
  return text || fallback;
}

function objectOrEmpty(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function stringWarnings(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => stringOrEmpty(item)).filter(Boolean))];
}

function normalizeText(value = "") {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function words(value = "") {
  return normalizeText(value).split(/\s+/).filter((word) => word.length > 2);
}

function cleanLabel(value = "") {
  const cleaned = value
    .replace(/^[\s•*-]+/, "")
    .replace(/\b(?:ajouter|ajoute|prévoir|prevoir|inclure|créer|creer|faire|réaliser|realiser)\b/gi, "")
    .replace(/\b(?:moi|un|une|le|la|les|du|des|devis|quote|client|cliente)\b/gi, "")
    .replace(/\b(?:pour|sur|concernant)\b/gi, "")
    .replace(/\b(?:ligne|prestation|service)\b\s*[:=-]?/gi, "")
    .replace(/\b(?:à|a|pour|de)\s*$/i, "")
    .replace(/^[\s:;,.–-]+|[\s:;,.–-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || value.trim();
}

function isIdentifiableServiceLabel(label: string) {
  const genericWords = new Set([
    "ajouter",
    "ajoute",
    "brief",
    "client",
    "cliente",
    "creer",
    "devis",
    "faire",
    "ligne",
    "moi",
    "prestation",
    "realiser",
    "service",
  ]);
  const labelWords = words(label);
  return labelWords.some((word) => !genericWords.has(word));
}

function titleCase(value: string) {
  const acronyms = new Map([["seo", "SEO"]]);
  return value
    .split(" ")
    .filter(Boolean)
    .map((part) => acronyms.get(normalizeText(part)) || part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

function isBudgetSegment(segment: string) {
  return /\b(?:budget|global|globale|enveloppe|maximum|max|plafond|autour de|environ)\b/i.test(segment)
    || /^\s*(?:pour|environ|autour de)\s+\d[\d\s.,]*\s*(?:€|euros|eur)/i.test(segment);
}

function extractExplicitPrices(description: string): ExplicitPrice[] {
  const segments = description
    .split(/[\n.;]+/)
    .map((segment) => segment.trim())
    .filter(Boolean);
  const prices: ExplicitPrice[] = [];

  for (const segment of segments) {
    if (isBudgetSegment(segment)) continue;

    const regex = /(.{3,}?)\s*(?:à|a|pour|:|-)?\s*(\d[\d\s.,]*)\s*(?:€|euros|eur)\s*(?:\/\s*(mois|month|mensuel|mensuelle))?/gi;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(segment))) {
      const amount = parseMoney(match[2]);
      if (!amount || amount < 0) continue;
      const rawLabel = cleanLabel(match[1]);
      const monthly = Boolean(match[3]) || /\b(?:mois|mensuel|mensuelle)\b/i.test(segment);
      let label = titleCase(rawLabel);
      if (monthly && !/\bmensuel/i.test(label)) label = `${label} mensuelle`;
      prices.push({ label, unitPrice: amount, monthly });
    }
  }

  return prices.slice(0, 8);
}

function findMoneyOccurrences(description: string): MoneyOccurrence[] {
  const matches: MoneyOccurrence[] = [];
  const regex = /(\d[\d\s.,]*)\s*(?:€|euros|eur)\s*(?:\/\s*(mois|month|mensuel|mensuelle))?/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(description))) {
    const amount = parseMoney(match[1]);
    if (!amount || amount <= 0) continue;
    matches.push({
      amount,
      monthly: Boolean(match[2]) || /\b(?:mois|mensuel|mensuelle)\b/i.test(match[0]),
      end: match.index + match[0].length,
    });
  }

  return matches;
}

function extractClientAfterPrice(description: string, priceEnd: number) {
  const tail = description.slice(priceEnd);
  const match = tail.match(/^\s*(?:pour|chez)\s+(?:le\s+client\s+|la\s+cliente\s+|client\s+|cliente\s+)?([^,.;\n]+)/i);
  if (!match?.[1]) return "";

  return match[1]
    .replace(/\b(?:devis|facture|prestation|service)\b.*$/i, "")
    .replace(/^[\s:;,.–-]+|[\s:;,.–-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectSingleServiceQuote(description: string, userDefaults: UserDefaults = {}): BriefDraft | null {
  const explicitPrices = extractExplicitPrices(description);
  const moneyOccurrences = findMoneyOccurrences(description);

  if (explicitPrices.length !== 1 || moneyOccurrences.length !== 1) return null;

  const explicit = explicitPrices[0];
  if (!isIdentifiableServiceLabel(explicit.label)) return null;

  const clientName = extractClientAfterPrice(description, moneyOccurrences[0].end);
  const label = explicit.label;
  const line: BriefLine = {
    label,
    description: explicit.monthly
      ? "Prix explicitement indiqué dans le brief, montant mensuel."
      : "Prix explicitement indiqué dans le brief.",
    quantity: 1,
    unitPrice: explicit.unitPrice,
    priceSource: "explicit",
  };

  return {
    intent: "draft_devis",
    client: {
      name: clientName,
      email: "",
      phone: "",
      city: "",
    },
    quote: {
      title: `Devis ${label}`,
      summary: "Brouillon de devis généré à partir du brief utilisateur.",
      lines: [line],
      total: computeTotal([line]),
      paymentTerms: stringOrEmpty(userDefaults.paymentTerms) || "Paiement à réception par virement.",
      legalMentions: stringOrEmpty(userDefaults.legalMentions) || "TVA non applicable, art. 293 B du CGI.",
    },
    warnings: [],
  };
}

function extractBudget(description: string) {
  const regexes = [
    /\b(?:budget|enveloppe|montant|global|globale|total|autour de|environ|maximum|max|plafond)\D{0,40}(\d[\d\s.,]*)\s*(?:€|euros|eur)/i,
    /\b(\d[\d\s.,]*)\s*(?:€|euros|eur)\D{0,20}\b(?:budget|global|globale|maximum|max|plafond)\b/i,
    /^\s*(?:pour|environ|autour de)\s+(\d[\d\s.,]*)\s*(?:€|euros|eur)/im,
  ];

  for (const regex of regexes) {
    const match = description.match(regex);
    if (!match?.[1]) continue;
    const value = parseMoney(match[1]);
    if (value && value > 0) return value;
  }

  return null;
}

function lineScore(line: BriefLine, explicit: ExplicitPrice) {
  const targetWords = new Set(words(`${line.label} ${line.description}`));
  const explicitWords = words(explicit.label);
  if (!explicitWords.length) return 0;
  const overlap = explicitWords.filter((word) => targetWords.has(word)).length;
  return overlap / explicitWords.length;
}

function applyExplicitPrices(lines: BriefLine[], explicitPrices: ExplicitPrice[], warnings: string[]) {
  const nextLines: BriefLine[] = lines.map((line) => ({ ...line }));
  const protectedIndexes = new Set<number>();

  for (const explicit of explicitPrices) {
    let bestIndex = -1;
    let bestScore = 0;

    nextLines.forEach((line, index) => {
      if (protectedIndexes.has(index)) return;
      const score = lineScore(line, explicit);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });

    if (bestIndex >= 0 && bestScore >= 0.34) {
      nextLines[bestIndex] = {
        ...nextLines[bestIndex],
        unitPrice: explicit.unitPrice,
        quantity: nextLines[bestIndex].quantity || 1,
        priceSource: "explicit",
      };
      protectedIndexes.add(bestIndex);
      continue;
    }

    if (nextLines.length < 8) {
      nextLines.push({
        label: explicit.label,
        description: explicit.monthly ? "Prix explicitement indiqué dans le brief, montant mensuel." : "Prix explicitement indiqué dans le brief.",
        quantity: 1,
        unitPrice: explicit.unitPrice,
        priceSource: "explicit",
      });
      protectedIndexes.add(nextLines.length - 1);
    } else {
      warnings.push(`Prix explicite détecté mais non ajouté faute de place : ${explicit.label} à ${explicit.unitPrice} €.`);
    }
  }

  return nextLines;
}

function rebalanceEstimatedLines(lines: BriefLine[], budget: number | null, warnings: string[]) {
  if (!budget) return lines;

  const explicitTotal = lines
    .filter((line) => line.priceSource === "explicit")
    .reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const estimatedLines = lines.filter((line) => line.priceSource === "estimated");
  const remaining = budget - explicitTotal;

  if (remaining < 0) {
    warnings.push("Les prix explicites dépassent le budget global détecté. Ils ont été conservés sans modification.");
    return lines;
  }

  if (estimatedLines.length === 0) {
    const total = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
    const tolerance = Math.max(100, budget * 0.12);
    if (Math.abs(total - budget) > tolerance) {
      warnings.push("Budget global détecté, mais aucune ligne estimée ne permet de répartir le reste.");
    }
    return lines;
  }

  const perLine = remaining / estimatedLines.length;
  return lines.map((line) => {
    if (line.priceSource === "explicit") return line;
    const quantity = line.quantity || 1;
    return {
      ...line,
      unitPrice: Math.max(0, Math.round((perLine / quantity) * 100) / 100),
    };
  });
}

function computeTotal(lines: BriefLine[]) {
  return Math.round(lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0) * 100) / 100;
}

async function findExistingClient(prisma: any, userId: string, clientName: string) {
  const name = clientName.trim();
  if (!name) return null;
  const normalizedName = normalizeText(name);
  const clients = await prisma.client.findMany({
    where: { userId },
    select: { id: true, name: true, email: true, phone: true, city: true },
  });
  return clients.find((client: any) => normalizeText(client.name) === normalizedName) || null;
}

function labelFromDescription(description: string) {
  return description
    .split(/[\n.;:]/)[0]
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function normalizeLine(rawLine: unknown, warnings: string[]): BriefLine {
  const line = objectOrEmpty(rawLine);
  const description = stringOrEmpty(line.description);
  const label = stringOrEmpty(line.label) || labelFromDescription(description);

  if (!label) {
    throw new BriefNormalizationError("Impossible de générer des lignes de devis.");
  }

  const quantity = parsePositiveMoney(line.quantity) ?? 1;
  const unitPrice = parseNonNegativeMoney(line.unitPrice);
  const rawPriceSource = stringOrEmpty(line.priceSource);

  if (unitPrice === null) {
    warnings.push(`Prix manquant ou invalide pour "${label}" : montant mis à 0 €.`);
  }

  return {
    label,
    description,
    quantity,
    unitPrice: unitPrice ?? 0,
    priceSource: rawPriceSource === "explicit" || rawPriceSource === "estimated"
      ? rawPriceSource
      : "estimated",
  };
}

export function normalizeAiBrief(raw: unknown, userPrompt: string, userDefaults: UserDefaults = {}): BriefDraft {
  const draft = objectOrEmpty(raw);
  const client = objectOrEmpty(draft.client);
  const quote = objectOrEmpty(draft.quote);
  const warnings = stringWarnings(draft.warnings);
  const rawLines = quote.lines;

  if (!Array.isArray(rawLines) || rawLines.length === 0) {
    throw new BriefNormalizationError("Impossible de générer des lignes de devis.");
  }
  if (rawLines.length > 8) {
    warnings.push("Le brief IA contenait plus de 8 lignes : seules les 8 premières ont été conservées.");
  }

  const explicitPrices = extractExplicitPrices(userPrompt);
  const budgetFromPrompt = extractBudget(userPrompt);
  const detectedBudget = budgetFromPrompt ?? parsePositiveMoney(draft.detectedBudget);
  let lines = rawLines.slice(0, 8).map((line) => normalizeLine(line, warnings));

  lines = applyExplicitPrices(lines, explicitPrices, warnings);
  lines = rebalanceEstimatedLines(lines, detectedBudget, warnings);

  if (!explicitPrices.length) {
    warnings.push("Aucun prix explicite détecté : certains prix sont estimés, vérifiez avant validation.");
  }

  const total = computeTotal(lines);
  if (detectedBudget) {
    const tolerance = Math.max(100, detectedBudget * 0.12);
    if (Math.abs(total - detectedBudget) > tolerance) {
      warnings.push("Le total recalculé reste éloigné du budget global détecté : vérifiez les montants avant validation.");
    }
  }

  const normalized: BriefDraft = {
    intent: "draft_devis",
    client: {
      name: stringOrEmpty(client.name),
      email: stringOrEmpty(client.email),
      phone: stringOrEmpty(client.phone),
      city: stringOrEmpty(client.city),
    },
    quote: {
      title: nonEmptyString(quote.title, "Brouillon de devis"),
      summary: nonEmptyString(quote.summary, "Brouillon de devis généré à partir du brief utilisateur."),
      lines,
      total,
      paymentTerms: nonEmptyString(
        quote.paymentTerms,
        stringOrEmpty(userDefaults.paymentTerms) || "Paiement à réception par virement.",
      ),
      legalMentions: nonEmptyString(
        quote.legalMentions,
        stringOrEmpty(userDefaults.legalMentions) || "TVA non applicable, art. 293 B du CGI.",
      ),
    },
    ...(detectedBudget ? { detectedBudget } : {}),
    warnings: [...new Set(warnings)],
  };

  return normalized;
}

function addClientResolution(draft: BriefDraft, existingClient: any) {
  const warnings = [...draft.warnings];
  const clientName = draft.client.name || existingClient?.name || "";
  if (!clientName) {
    warnings.push("Aucun client clair détecté : sélectionnez ou créez un client avant d'enregistrer le devis.");
  }

  return {
    ...draft,
    client: {
      name: clientName,
      email: draft.client.email || existingClient?.email || "",
      phone: draft.client.phone || existingClient?.phone || "",
      city: draft.client.city || existingClient?.city || "",
      existingClientId: existingClient?.id || null,
      existingClientName: existingClient?.name || "",
      status: existingClient ? "existing" : clientName ? "new" : "missing",
    },
    warnings: [...new Set(warnings)],
  };
}

const SYSTEM_PROMPT = `Tu es l'assistant de structuration de brief d'OtaBill.
Ta seule tâche est de transformer un brief libre et parfois désordonné en données exploitables pour OtaBill.
Tu ne crées rien en base, tu n'exécutes aucune action, tu ne fais pas de facture.

RÉPONSE OBLIGATOIRE :
- Réponds uniquement avec un objet JSON valide.
- Pas de markdown.
- Pas de bloc de code.
- Pas de texte avant ou après le JSON.
- Aucun champ supplémentaire.
- Le champ intent vaut toujours "draft_devis".
- Les seuls champs top-level autorisés sont exactement : intent, client, quote, detectedBudget, warnings.
- Dans quote.lines, les seuls champs autorisés sont exactement : label, description, quantity, unitPrice, priceSource.

Structure obligatoire exacte :
${EXPECTED_FORMAT}

Règles :
- Extrais le client si le brief le mentionne.
- Extrais les lignes de prestations présentes dans le brief.
- Les prix explicitement donnés dans le brief doivent être repris tels quels et marqués priceSource="explicit".
- Les prix non donnés peuvent être estimés et marqués priceSource="estimated".
- Si un budget global est donné, renseigne detectedBudget.
- Si aucun budget global strictement positif n'est donné, omets detectedBudget.
- Ne remplace jamais un prix explicitement donné par une estimation.
- Si le brief est incomplet, ajoute une alerte courte dans warnings au lieu d'inventer.
- Les montants sont en euros HT.
- lines doit contenir entre 1 et 8 lignes.`;

export const draftDevis: Tool = {
  definition: {
    name: "draft_devis",
    description:
      "Structure avec Ollama/Hermes 3 un brief libre en client détecté et brouillon de devis validé. Ne crée jamais de client ni de devis en base.",
    category: "quotes",
    permissions: ["read"],
    params: [
      { name: "description", type: "string", description: "Brief libre à structurer", required: true },
    ],
    output: {
      type: "object",
      description: "Brief structuré et validé côté backend, prêt à préremplir l'éditeur",
      properties: {
        client: { type: "object", description: "Client détecté, avec statut existing/new/missing" },
        quote: { type: "object", description: "Brouillon de devis structuré" },
        detectedBudget: { type: "number", description: "Budget global détecté si présent" },
        warnings: { type: "array", description: "Alertes et ambiguïtés à vérifier" },
      },
    },
    examples: [
      {
        title: "Brief structuré avec prix explicites",
        input: {
          description:
            "Client : Mireille Grodo. Créer un site WordPress vitrine. Ajouter formulaire de contact à 300 €. SEO de base à 500 €. Maintenance 80 €/mois. Budget global autour de 3500 €.",
        },
        output: {
          intent: "draft_devis",
          client: { name: "Mireille Grodo" },
          quote: {
            title: "Site WordPress vitrine",
            summary: "Création d'un site vitrine WordPress avec formulaire, SEO de base et maintenance.",
            lines: [
              { label: "Formulaire de contact", description: "Ajout d'un formulaire de contact", quantity: 1, unitPrice: 300, priceSource: "explicit" },
              { label: "SEO de base", description: "Optimisation initiale", quantity: 1, unitPrice: 500, priceSource: "explicit" },
              { label: "Maintenance mensuelle", description: "Maintenance indiquée au mois", quantity: 1, unitPrice: 80, priceSource: "explicit" },
            ],
            paymentTerms: "Paiement à réception par virement.",
            legalMentions: "TVA non applicable, art. 293 B du CGI.",
          },
          detectedBudget: 3500,
          warnings: ["Certains prix sont estimés, vérifiez avant validation."],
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
        error: "Collez un brief un peu plus complet.",
      };
    }

    const explicitPrices = extractExplicitPrices(description);
    const detectedBudget = extractBudget(description);
    const user = await context.prisma.user.findUnique({
      where: { id: context.userId },
      select: { paymentTerms: true, legalMentions: true },
    });

    const singleServiceQuote = detectSingleServiceQuote(description, {
      paymentTerms: user?.paymentTerms,
      legalMentions: user?.legalMentions,
    });
    if (singleServiceQuote) {
      logDev("single_service_quote", singleServiceQuote);
      const parsed = briefSchema.safeParse(singleServiceQuote);
      if (!parsed.success) {
        logDev("final_zod_error", formatZodError(parsed.error));
        return {
          success: false,
          data: null,
          requiresConfirmation: false,
          error: GENERIC_BRIEF_ERROR,
        };
      }

      const existingClient = await findExistingClient(context.prisma, context.userId, parsed.data.client.name);
      const draft = addClientResolution(parsed.data, existingClient);

      return {
        success: true,
        requiresConfirmation: true,
        confirmationMessage: "Utiliser ce brief structuré pour préremplir un devis ?",
        data: draft,
        pendingAction: {
          tool: "draft_devis",
          payload: draft,
        },
      };
    }

    const userPrompt = [
      "Brief utilisateur :",
      description,
      "",
      detectedBudget ? `Budget global détecté côté backend : ${detectedBudget} €.` : "Aucun budget global détecté côté backend.",
      explicitPrices.length
        ? `Prix explicites détectés côté backend à protéger : ${explicitPrices.map((item) => `${item.label} = ${item.unitPrice} €`).join("; ")}.`
        : "Aucun prix explicite fiable détecté côté backend.",
      "",
      "Rappel : retourne uniquement le JSON au format OtaBill strict.",
      "Valeurs par défaut si utiles :",
      `paymentTerms: ${user?.paymentTerms || "Paiement à réception par virement."}`,
      `legalMentions: ${user?.legalMentions || "TVA non applicable, art. 293 B du CGI."}`,
    ].join("\n");

    const content = await chatWithOllama([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ]);
    logDev("raw_ollama", content);

    let raw: unknown;
    try {
      raw = findJsonObject(content);
    } catch (error) {
      logDev("json_parse_error", error);
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: GENERIC_BRIEF_ERROR,
      };
    }
    logDev("extracted_json", raw);

    let normalized: BriefDraft;
    try {
      normalized = normalizeAiBrief(raw, description, {
        paymentTerms: user?.paymentTerms,
        legalMentions: user?.legalMentions,
      });
    } catch (error) {
      logDev("normalization_error", error);
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: error instanceof BriefNormalizationError ? error.message : GENERIC_BRIEF_ERROR,
      };
    }
    logDev("normalized_json", normalized);

    const parsed = briefSchema.safeParse(normalized);
    if (!parsed.success) {
      logDev("final_zod_error", formatZodError(parsed.error));
      return {
        success: false,
        data: null,
        requiresConfirmation: false,
        error: GENERIC_BRIEF_ERROR,
      };
    }

    const existingClient = await findExistingClient(context.prisma, context.userId, parsed.data.client.name);
    const draft = addClientResolution(parsed.data, existingClient);

    return {
      success: true,
      requiresConfirmation: true,
      confirmationMessage: "Utiliser ce brief structuré pour préremplir un devis ?",
      data: draft,
      pendingAction: {
        tool: "draft_devis",
        payload: draft,
      },
    };
  },
};
