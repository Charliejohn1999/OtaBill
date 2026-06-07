import { z } from "zod";
import { chatWithOllama } from "./ollama.js";

const lineSuggestionSchema = z.object({
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().min(1).max(900),
  detectedPrice: z.number().finite().positive().optional(),
}).strict();

export type LineAssistantSuggestion = z.infer<typeof lineSuggestionSchema>;

function parseMoney(value: string) {
  const parsed = Number(value.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function detectLinePrice(prompt: string) {
  const match = prompt.match(/(\d[\d\s.,]*)\s*(?:€|euros?|eur)(?=\s|$|[.,;:!?])/i);
  return match ? parseMoney(match[1]) : null;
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

export function normalizeLineAssistantResponse(raw: unknown, userPrompt: string): LineAssistantSuggestion {
  const source = raw && typeof raw === "object" && !Array.isArray(raw)
    ? raw as Record<string, unknown>
    : {};
  const prompt = userPrompt.trim();
  const title = stringOrEmpty(source.title) || stringOrEmpty(source.label) || normalizeTitleFromPrompt(prompt);
  const description = stringOrEmpty(source.description)
    || `Prestation réalisée selon le brief fourni : ${prompt}`;
  const promptPrice = detectLinePrice(prompt);
  const modelPrice = parseDetectedPrice(source.detectedPrice ?? source.price ?? source.unitPrice);
  const detectedPrice = promptPrice ?? modelPrice;

  const suggestion: LineAssistantSuggestion = {
    title,
    description,
    ...(detectedPrice ? { detectedPrice } : {}),
  };

  return lineSuggestionSchema.parse(suggestion);
}

export async function generateLineSuggestion(userPrompt: string) {
  const prompt = userPrompt.trim();
  const content = await chatWithOllama([
    {
      role: "system",
      content: [
        "Tu aides à rédiger UNE ligne professionnelle pour un devis ou une facture.",
        "Retourne uniquement un objet JSON strict.",
        "Ne crée pas de devis, facture, client, total, conditions, PDF ou brouillon.",
        "Ne crée pas plusieurs lignes.",
        "Le JSON attendu est {\"title\":\"...\",\"description\":\"...\",\"detectedPrice\":1200}.",
        "detectedPrice est optionnel et doit être présent seulement si un prix est explicitement mentionné.",
        "Le titre doit être court et professionnel. La description doit être claire, commerciale et facturable.",
      ].join(" "),
    },
    {
      role: "user",
      content: prompt,
    },
  ]);

  return normalizeLineAssistantResponse(findJsonObject(content), prompt);
}
