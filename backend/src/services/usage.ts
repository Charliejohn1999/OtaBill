import { businessDay } from "../domain/calendar.js";
import { captureException } from "../utils/sentry.js";
import { recordQuotaDenied } from "./runtimeMetrics.js";

// Compteurs d'usage par compte (audit de décembre 2026, SEC-03, IA-02,
// IA-03). Avant, rien ne bornait ce qu'un compte pouvait consommer en une
// journée : e-mails au nom du domaine, messages d'Otarie facturés au jeton,
// recherches web payantes. Un compte compromis, ou un assistant qui
// s'emballe, n'avait que la limite par minute devant lui.
//
// Un compteur vit en base (table UsageCounter) : il survit à un redémarrage
// et vaut pour toutes les instances. L'incrément est refusé par la base
// elle-même au-delà du plafond, donc des requêtes simultanées ne le
// dépassent pas.

export type UsageKind = "email" | "ai_chat" | "web_search" | "site_lookup" | "mcp_write" | "mcp_act" | "oauth_metadata";
export type UsageWindow = "day" | "month" | "short";

// Jour et mois en heure suisse, comme toutes les dates d'OtaBill.
export const dayPeriod = (now: Date) => businessDay(now);
export const monthPeriod = (now: Date) => businessDay(now).slice(0, 7);
export const shortPeriod = (now: Date, windowMs: number) => `w:${Math.floor(now.getTime() / windowMs)}`;

export type UsageKey = { userId: string; kind: UsageKind; scope?: string; period: string };

const whereOf = (key: UsageKey) => ({ userId: key.userId, kind: key.kind, scope: key.scope ?? "", period: key.period });

// Prend une unité si le compteur est sous le plafond (0 : pas de plafond, on
// compte seulement). Sûr dans une transaction : la ligne est créée par un
// INSERT … ON CONFLICT DO NOTHING, jamais par un INSERT qui peut échouer.
export async function takeUsage(db: any, key: UsageKey, limit: number): Promise<boolean> {
  const where = whereOf(key);
  const bounded = limit > 0 ? { ...where, count: { lt: limit } } : where;
  const first = await db.usageCounter.updateMany({ where: bounded, data: { count: { increment: 1 } } });
  if (first.count === 1) return true;
  await db.usageCounter.createMany({ data: [{ ...where, count: 0 }], skipDuplicates: true });
  const second = await db.usageCounter.updateMany({ where: bounded, data: { count: { increment: 1 } } });
  return second.count === 1;
}

// Rend une unité prise à tort (un second plafond a refusé ensuite).
export async function releaseUsage(db: any, key: UsageKey) {
  await db.usageCounter.updateMany({ where: { ...whereOf(key), count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}

export async function usageCount(db: any, key: UsageKey): Promise<number> {
  const row = await db.usageCounter.findUnique({ where: { userId_kind_scope_period: whereOf(key) }, select: { count: true } });
  return row?.count ?? 0;
}

export type QuotaLimits = { day?: number; month?: number };
export type QuotaDecision = { allowed: true } | { allowed: false; window: "day" | "month"; limit: number };

type Log = { warn: (details: Record<string, unknown>, message: string) => void };

// Première fois qu'un plafond refuse dans la période : une alerte, une seule
// (journal, Sentry). Les refus suivants ne font que compter dans /metrics.
export async function noteQuotaReached(db: any, key: UsageKey, limit: number, log?: Log) {
  recordQuotaDenied(key.kind);
  try {
    await db.usageCounter.createMany({ data: [{ ...whereOf(key), count: 0 }], skipDuplicates: true });
    const marked = await db.usageCounter.updateMany({ where: { ...whereOf(key), alertedAt: null }, data: { alertedAt: new Date() } });
    if (marked.count !== 1) return;
  } catch {
    // L'alerte ne doit jamais faire échouer la requête qui l'a déclenchée.
    return;
  }
  const details = { userId: key.userId, usageKind: key.kind, usageScope: key.scope || undefined, period: key.period, limit };
  log?.warn(details, "Usage quota reached");
  captureException(new Error(`Usage quota reached: ${key.kind}`), details);
}

// Plafond du jour puis du mois. Un refus du mois rend l'unité prise sur le
// jour : le compteur du jour ne compte que ce qui est réellement parti.
export async function takeQuota(
  db: any,
  subject: { userId: string; kind: UsageKind; scope?: string },
  limits: QuotaLimits,
  now: Date,
  log?: Log,
): Promise<QuotaDecision> {
  const day: UsageKey = { ...subject, period: dayPeriod(now) };
  const month: UsageKey = { ...subject, period: monthPeriod(now) };
  if (limits.day !== undefined && !(await takeUsage(db, day, limits.day))) {
    await noteQuotaReached(db, day, limits.day, log);
    return { allowed: false, window: "day", limit: limits.day };
  }
  if (limits.month !== undefined && !(await takeUsage(db, month, limits.month))) {
    if (limits.day !== undefined) await releaseUsage(db, day);
    await noteQuotaReached(db, month, limits.month, log);
    return { allowed: false, window: "month", limit: limits.month };
  }
  return { allowed: true };
}

// --- Otarie IA : jetons et coût estimé ------------------------------------

export type ModelUsage = { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number };

export const emptyModelUsage = (): ModelUsage => ({ inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 });

const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

// Usage renvoyé par l'API Messages (les champs absents valent zéro).
export function modelUsageOf(usage: unknown): ModelUsage {
  const data = (usage ?? {}) as Record<string, unknown>;
  return {
    inputTokens: count(data.input_tokens),
    outputTokens: count(data.output_tokens),
    cacheReadTokens: count(data.cache_read_input_tokens),
    cacheWriteTokens: count(data.cache_creation_input_tokens),
  };
}

export function addModelUsage(total: ModelUsage, part: ModelUsage) {
  total.inputTokens += part.inputTokens;
  total.outputTokens += part.outputTokens;
  total.cacheReadTokens += part.cacheReadTokens;
  total.cacheWriteTokens += part.cacheWriteTokens;
}

export type ModelPrice = { inputUsdPerMTok: number; outputUsdPerMTok: number; cacheReadUsdPerMTok?: number };

// Tarifs publics de l'API Anthropic, en dollars par million de jetons, relevés
// en novembre 2026. C'est une estimation pour borner un compte, pas une
// facture : AI_CHAT_PRICE_INPUT_USD_PER_MTOK et
// AI_CHAT_PRICE_OUTPUT_USD_PER_MTOK remplacent ces valeurs (autre modèle,
// autre fournisseur, changement de tarif).
const KNOWN_PRICES: Record<string, ModelPrice> = {
  "claude-fable-5-2": { inputUsdPerMTok: 8, outputUsdPerMTok: 40, cacheReadUsdPerMTok: 0.2 },
  "claude-fable-5-1": { inputUsdPerMTok: 10, outputUsdPerMTok: 50 },
  "claude-fable-5": { inputUsdPerMTok: 10, outputUsdPerMTok: 50 },
  "claude-opus-5-5": { inputUsdPerMTok: 4, outputUsdPerMTok: 20, cacheReadUsdPerMTok: 0.2 },
  "claude-opus-5": { inputUsdPerMTok: 5, outputUsdPerMTok: 25 },
  "claude-opus-4-8": { inputUsdPerMTok: 5, outputUsdPerMTok: 25 },
  "claude-sonnet-5-5": { inputUsdPerMTok: 2, outputUsdPerMTok: 10, cacheReadUsdPerMTok: 0.1 },
  "claude-sonnet-5": { inputUsdPerMTok: 2, outputUsdPerMTok: 10 },
  "claude-haiku-5-5": { inputUsdPerMTok: 0.1, outputUsdPerMTok: 0.5 },
};

export function modelPrice(model: string, override?: { input?: number; output?: number }): ModelPrice | null {
  const known = KNOWN_PRICES[model];
  const input = override?.input ?? known?.inputUsdPerMTok;
  const output = override?.output ?? known?.outputUsdPerMTok;
  if (input === undefined || output === undefined) return null;
  return {
    inputUsdPerMTok: input,
    outputUsdPerMTok: output,
    cacheReadUsdPerMTok: override?.input === undefined ? known?.cacheReadUsdPerMTok : undefined,
  };
}

// Coût estimé d'un tour, en millionièmes de dollar. Écriture de cache à
// 1,25 fois le prix d'entrée, lecture au tarif du modèle ou à un dixième.
export function estimateCostMicros(usage: ModelUsage, price: ModelPrice | null): number {
  if (!price) return 0;
  const cacheRead = price.cacheReadUsdPerMTok ?? price.inputUsdPerMTok * 0.1;
  return Math.round(
    usage.inputTokens * price.inputUsdPerMTok
    + usage.cacheWriteTokens * price.inputUsdPerMTok * 1.25
    + usage.cacheReadTokens * cacheRead
    + usage.outputTokens * price.outputUsdPerMTok,
  );
}

// Ajoute la consommation d'un message au mois du compte.
export async function recordAiUsage(db: any, userId: string, now: Date, usage: ModelUsage, costMicros: number) {
  const input = usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens;
  if (!input && !usage.outputTokens && !costMicros) return;
  const where = whereOf({ userId, kind: "ai_chat", period: monthPeriod(now) });
  await db.usageCounter.createMany({ data: [{ ...where, count: 0 }], skipDuplicates: true });
  await db.usageCounter.updateMany({
    where,
    data: { inputTokens: { increment: input }, outputTokens: { increment: usage.outputTokens }, costMicros: { increment: costMicros } },
  });
}

// Le budget mensuel du compte est-il dépensé ? (0 : pas de budget.)
export async function aiBudgetSpent(db: any, userId: string, now: Date, budgetUsd: number): Promise<boolean> {
  if (!(budgetUsd > 0)) return false;
  const row = await db.usageCounter.findUnique({
    where: { userId_kind_scope_period: whereOf({ userId, kind: "ai_chat", period: monthPeriod(now) }) },
    select: { costMicros: true },
  });
  return Number(row?.costMicros ?? 0) >= budgetUsd * 1_000_000;
}

export type UsageSummary = {
  emailsToday: number;
  aiMessagesToday: number;
  aiMessagesMonth: number;
  aiInputTokensMonth: number;
  aiOutputTokensMonth: number;
  aiEstimatedCostUsdMonth: number;
  webSearchesMonth: number;
  siteLookupsToday: number;
  mcpWritesToday: number;
};

const emptySummary = (): UsageSummary => ({
  emailsToday: 0, aiMessagesToday: 0, aiMessagesMonth: 0, aiInputTokensMonth: 0, aiOutputTokensMonth: 0,
  aiEstimatedCostUsdMonth: 0, webSearchesMonth: 0, siteLookupsToday: 0, mcpWritesToday: 0,
});

// Consommation du jour et du mois de plusieurs comptes, pour l'espace
// d'administration : une seule requête pour toute une page d'utilisateurs.
export async function usageSummaries(db: any, userIds: string[], now: Date): Promise<Map<string, UsageSummary>> {
  const day = dayPeriod(now);
  const month = monthPeriod(now);
  const summaries = new Map<string, UsageSummary>(userIds.map((id) => [id, emptySummary()]));
  if (!userIds.length) return summaries;
  const rows: Array<{ userId: string; kind: string; period: string; count: number; inputTokens: bigint; outputTokens: bigint; costMicros: bigint }> =
    await db.usageCounter.findMany({
      where: { userId: { in: userIds }, period: { in: [day, month] } },
      select: { userId: true, kind: true, period: true, count: true, inputTokens: true, outputTokens: true, costMicros: true },
    });
  for (const row of rows) {
    const summary = summaries.get(row.userId);
    if (!summary) continue;
    const today = row.period === day;
    if (row.kind === "email" && today) summary.emailsToday += row.count;
    if (row.kind === "site_lookup" && today) summary.siteLookupsToday += row.count;
    if (row.kind === "mcp_write" && today) summary.mcpWritesToday += row.count;
    if (row.kind === "web_search" && !today) summary.webSearchesMonth += row.count;
    if (row.kind === "ai_chat" && today) summary.aiMessagesToday += row.count;
    if (row.kind === "ai_chat" && !today) {
      summary.aiMessagesMonth += row.count;
      summary.aiInputTokensMonth += Number(row.inputTokens);
      summary.aiOutputTokensMonth += Number(row.outputTokens);
      summary.aiEstimatedCostUsdMonth += Number(row.costMicros) / 1_000_000;
    }
  }
  return summaries;
}
