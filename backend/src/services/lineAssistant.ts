import { z } from "zod";
import { chatWithOllama } from "./ollama.js";
import { minimizeAiPrompt } from "./aiPrivacy.js";

const lineSuggestionSchema = z.object({
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().min(1).max(900),
  detectedPrice: z.number().finite().positive().optional(),
}).strict();

export type LineAssistantSuggestion = z.infer<typeof lineSuggestionSchema>;

const readyResultSchema = z.object({
  status: z.literal("ready"),
  lines: z.array(lineSuggestionSchema).min(1).max(8),
}).strict();

const clarificationResultSchema = z.object({
  status: z.literal("clarification"),
  question: z.string().trim().min(1).max(500),
}).strict();

const lineAssistantResultSchema = z.union([readyResultSchema, clarificationResultSchema]);

export type LineAssistantResult = z.infer<typeof lineAssistantResultSchema>;

type ExplicitLineItem = {
  title: string;
  detectedPrice: number;
};

function parseMoney(value: string) {
  const parsed = Number(value.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function detectLinePrice(prompt: string) {
  const match = prompt.match(/(\d[\d\s.,]*)\s*(?:€|euros?|eur)(?=\s|$|[.,;:!?])/i);
  return match ? parseMoney(match[1]) : null;
}

function normalizeSearchText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cleanServiceTitle(value: string) {
  const cleaned = value
    .replace(/^[\s•*:-]+/, "")
    .replace(/\b(?:créer|creer|faire|ajouter|une|un|ligne|prestation|devis|facture|pour)\b/gi, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s:;,.–-]+|[\s:;,.–-]+$/g, "")
    .trim();
  return cleaned;
}

export function detectExplicitLineItems(prompt: string): ExplicitLineItem[] {
  const items: ExplicitLineItem[] = [];
  const regex = /([^€\n;]+?)\s*(\d[\d\s.,]*)\s*(?:€|euros?|eur)(?=\s|$|[.,;:!?])/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(prompt))) {
    const title = cleanServiceTitle(match[1]);
    const detectedPrice = parseMoney(match[2]);
    if (title && detectedPrice) items.push({ title, detectedPrice });
  }

  return items;
}

export function getClarificationQuestion(prompt: string) {
  const normalized = ` ${normalizeSearchText(prompt)} `;
  const hasConnector = /\b(?:avec|et|incluant|inclut|comprenant|plus)\b/.test(normalized);
  const serviceTerms = ["crm", "migration", "formation", "import"];
  const detectedTerms = serviceTerms.filter((term) => normalized.includes(` ${term} `));
  const explicitItems = detectExplicitLineItems(prompt);
  const hasCrmBundle = normalized.includes(" crm ")
    && (normalized.includes(" migration ") || normalized.includes(" import "))
    && normalized.includes(" formation ");

  if (explicitItems.length <= 1 && hasConnector && hasCrmBundle) {
    const labels = detectedTerms.slice(0, 4).map((term) => term === "crm" ? "CRM" : term);
    return `J'hésite entre une seule prestation complète ou plusieurs lignes distinctes (${labels.join(", ")}). Que souhaitez-vous ?`;
  }

  return null;
}

export function findJsonObject(text: string) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Réponse IA vide.");

  try {
    return JSON.parse(trimmed);
  } catch {
    // Fall through and extract the first balanced object.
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
    if (char === "\"") {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
    if (depth === 0) return JSON.parse(trimmed.slice(start, i + 1));
  }

  throw new Error("JSON incomplet dans la réponse IA.");
}

function stringOrEmpty(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeTitleFromPrompt(prompt: string) {
  const cleaned = prompt
    .replace(/\d[\d\s.,]*\s*(?:€|euros?|eur)(?=\s|$|[.,;:!?])/gi, "")
    .replace(/\b(?:créer|creer|faire|ajouter|une|un|ligne|prestation|devis|facture|pour)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "Prestation professionnelle";
  return cleaned.length > 120 ? `${cleaned.slice(0, 117).trim()}...` : cleaned;
}

function parseDetectedPrice(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "string" ? parseMoney(value) : Number(value);
  return parsed !== null && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function objectOrEmpty(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function normalizeLine(rawLine: unknown, userPrompt: string, fallbackTitle?: string): LineAssistantSuggestion {
  const source = objectOrEmpty(rawLine);
  const prompt = userPrompt.trim();
  const title = stringOrEmpty(source.title) || stringOrEmpty(source.label) || fallbackTitle || normalizeTitleFromPrompt(prompt);
  const description = stringOrEmpty(source.description)
    || `Prestation réalisée selon le brief fourni : ${title}.`;
  const modelPrice = parseDetectedPrice(source.detectedPrice ?? source.price ?? source.unitPrice);

  const suggestion: LineAssistantSuggestion = {
    title,
    description,
    ...(modelPrice ? { detectedPrice: modelPrice } : {}),
  };

  return lineSuggestionSchema.parse(suggestion);
}

function applyPromptPrices(lines: LineAssistantSuggestion[], prompt: string) {
  const explicitItems = detectExplicitLineItems(prompt);
  const promptPrice = detectLinePrice(prompt);

  if (explicitItems.length >= 2) {
    return lines.map((line, index) => ({
      ...line,
      title: line.title || explicitItems[index]?.title || "Prestation professionnelle",
      ...(explicitItems[index]?.detectedPrice ? { detectedPrice: explicitItems[index].detectedPrice } : {}),
    }));
  }

  if (lines.length === 1 && promptPrice) {
    return [{ ...lines[0], detectedPrice: promptPrice }];
  }

  return lines;
}

function normalizeReadyLines(raw: unknown, userPrompt: string) {
  const source = objectOrEmpty(raw);
  const explicitItems = detectExplicitLineItems(userPrompt);
  const rawLines = Array.isArray(source.lines)
    ? source.lines
    : Array.isArray(source.items)
      ? source.items
      : [source];

  const fallbackLines = explicitItems.length >= 2
    ? explicitItems.map((item) => ({
        title: item.title,
        description: `Prestation ${item.title} réalisée selon le brief fourni.`,
        detectedPrice: item.detectedPrice,
      }))
    : [];

  const linesToNormalize = explicitItems.length >= 2 && rawLines.length < explicitItems.length
    ? fallbackLines
    : rawLines.length
      ? rawLines
      : fallbackLines;

  const normalized = linesToNormalize
    .slice(0, 8)
    .map((line, index) => normalizeLine(line, userPrompt, explicitItems[index]?.title));

  return applyPromptPrices(normalized.length ? normalized : fallbackLines, userPrompt);
}

export function normalizeLineAssistantResponse(raw: unknown, userPrompt: string): LineAssistantResult {
  const source = objectOrEmpty(raw);
  const status = stringOrEmpty(source.status);
  const clarificationQuestion = stringOrEmpty(source.question) || stringOrEmpty(source.clarification);
  const deterministicQuestion = getClarificationQuestion(userPrompt);
  const explicitItems = detectExplicitLineItems(userPrompt);

  if (explicitItems.length < 2 && (status === "clarification" || clarificationQuestion || deterministicQuestion)) {
    return lineAssistantResultSchema.parse({
      status: "clarification",
      question: clarificationQuestion || deterministicQuestion || "Souhaitez-vous une seule ligne ou plusieurs lignes distinctes ?",
    });
  }

  return lineAssistantResultSchema.parse({
    status: "ready",
    lines: normalizeReadyLines(raw, userPrompt),
  });
}

export async function generateLineSuggestion(userPrompt: string) {
  const prompt = userPrompt.trim();
  const clarificationQuestion = getClarificationQuestion(prompt);
  if (clarificationQuestion) {
    return normalizeLineAssistantResponse({ status: "clarification", question: clarificationQuestion }, prompt);
  }

  const content = await chatWithOllama([
    {
      role: "system",
      content: [
        "Tu aides à rédiger une ou plusieurs lignes professionnelles pour un devis ou une facture.",
        "Retourne uniquement un objet JSON strict.",
        "Ne crée pas de devis, facture, client, total, conditions, PDF ou brouillon.",
        "Si la demande contient plusieurs prestations distinctes avec forte confiance, retourne plusieurs lignes.",
        "Si la demande est ambiguë, retourne {\"status\":\"clarification\",\"question\":\"...\"}.",
        "Sinon retourne {\"status\":\"ready\",\"lines\":[{\"title\":\"...\",\"description\":\"...\",\"detectedPrice\":1200}]}",
        "detectedPrice est optionnel et doit être présent seulement si un prix est explicitement mentionné.",
        "Le titre doit être court et professionnel. Chaque description doit être claire, commerciale et facturable.",
      ].join(" "),
    },
    {
      role: "user",
      content: minimizeAiPrompt(prompt),
    },
  ]);

  return normalizeLineAssistantResponse(findJsonObject(content), prompt);
}
