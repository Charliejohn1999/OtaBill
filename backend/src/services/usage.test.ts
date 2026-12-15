import assert from "node:assert/strict";
import test from "node:test";
import { resolveUsageLimits } from "../config.js";
import { usageCounterFake } from "../testing/usageCounterFake.js";
import {
  aiBudgetSpent, dayPeriod, estimateCostMicros, modelPrice, modelUsageOf, monthPeriod, recordAiUsage, shortPeriod, takeQuota, takeUsage, usageSummaries,
} from "./usage.js";

// Audit de décembre 2026, SEC-03 et IA-02 : plafonds d'usage par compte.

test("periods follow the Swiss calendar: a send at 23:30 UTC on 31 December belongs to January", () => {
  const instant = new Date("2026-12-31T23:30:00Z");
  assert.equal(dayPeriod(instant), "2027-01-01");
  assert.equal(monthPeriod(instant), "2027-01");
  assert.equal(shortPeriod(new Date(600_000 * 7 + 5), 600_000), "w:7");
});

test("takeUsage grants units up to the limit, then refuses; zero means no limit", async () => {
  const db = { usageCounter: usageCounterFake() };
  const key = { userId: "u1", kind: "email" as const, period: "2026-12-15" };
  assert.deepEqual([await takeUsage(db, key, 2), await takeUsage(db, key, 2), await takeUsage(db, key, 2)], [true, true, false]);
  const free = { ...key, kind: "site_lookup" as const };
  for (let index = 0; index < 5; index += 1) assert.equal(await takeUsage(db, free, 0), true);
  assert.equal(db.usageCounter.total("site_lookup"), 5);
});

test("takeQuota gives the unit back to the day when the month refuses, and warns once per period", async () => {
  const db = { usageCounter: usageCounterFake() };
  const warnings: Array<Record<string, unknown>> = [];
  const log = { warn: (details: Record<string, unknown>) => { warnings.push(details); } };
  const now = new Date("2026-12-15T10:00:00Z");
  const subject = { userId: "u1", kind: "ai_chat" as const };
  assert.deepEqual(await takeQuota(db, subject, { day: 5, month: 1 }, now, log), { allowed: true });
  assert.deepEqual(await takeQuota(db, subject, { day: 5, month: 1 }, now, log), { allowed: false, window: "month", limit: 1 });
  assert.deepEqual(await takeQuota(db, subject, { day: 5, month: 1 }, now, log), { allowed: false, window: "month", limit: 1 });
  const day = await db.usageCounter.findUnique({ where: { userId_kind_scope_period: { ...subject, scope: "", period: "2026-12-15" } } });
  assert.equal(day?.count, 1, "refused messages are not counted in the day");
  assert.equal(warnings.length, 1);
  assert.deepEqual(warnings[0], { userId: "u1", usageKind: "ai_chat", usageScope: undefined, period: "2026-12", limit: 1 });
});

test("the estimated cost follows the model's public price, cache reads and writes included", () => {
  const usage = modelUsageOf({ input_tokens: 1_000_000, output_tokens: 100_000, cache_read_input_tokens: 2_000_000, cache_creation_input_tokens: 400_000 });
  // Opus 5.5 : 4 $ + 2 $ de sortie + 0,40 $ de lecture + 2 $ d'écriture.
  assert.equal(estimateCostMicros(usage, modelPrice("claude-opus-5-5")), 8_400_000);
  // Modèle inconnu sans prix configuré : pas de coût, les compteurs restent.
  assert.equal(modelPrice("deepseek-chat"), null);
  assert.equal(estimateCostMicros(usage, null), 0);
  // Prix donnés par l'environnement : ils remplacent la table.
  assert.deepEqual(modelPrice("deepseek-chat", { input: 0.5, output: 2 }), { inputUsdPerMTok: 0.5, outputUsdPerMTok: 2, cacheReadUsdPerMTok: undefined });
  assert.equal(estimateCostMicros(usage, modelPrice("deepseek-chat", { input: 0.5, output: 2 })), 500_000 + 200_000 + 100_000 + 250_000);
  // Usage absent ou partiel (fournisseur qui ne le renvoie pas).
  assert.deepEqual(modelUsageOf(undefined), { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 });
});

test("the monthly budget is spent once the recorded cost reaches it, and the admin summary adds it up", async () => {
  const db = { usageCounter: usageCounterFake() };
  const now = new Date("2026-12-15T10:00:00Z");
  assert.equal(await aiBudgetSpent(db, "u1", now, 1), false);
  await recordAiUsage(db, "u1", now, { inputTokens: 1000, outputTokens: 200, cacheReadTokens: 500, cacheWriteTokens: 0 }, 600_000);
  assert.equal(await aiBudgetSpent(db, "u1", now, 1), false);
  await recordAiUsage(db, "u1", now, { inputTokens: 1000, outputTokens: 200, cacheReadTokens: 0, cacheWriteTokens: 0 }, 400_000);
  assert.equal(await aiBudgetSpent(db, "u1", now, 1), true);
  assert.equal(await aiBudgetSpent(db, "u1", now, 0), false, "no budget configured");
  assert.equal(await aiBudgetSpent(db, "u2", now, 1), false);

  await takeQuota(db, { userId: "u1", kind: "ai_chat" }, { day: 10, month: 100 }, now);
  await takeUsage(db, { userId: "u1", kind: "email", period: dayPeriod(now) }, 100);
  const summary = (await usageSummaries(db, ["u1", "u2"], now)).get("u1")!;
  assert.equal(summary.emailsToday, 1);
  assert.equal(summary.aiMessagesToday, 1);
  assert.equal(summary.aiMessagesMonth, 1);
  assert.equal(summary.aiInputTokensMonth, 2500);
  assert.equal(summary.aiOutputTokensMonth, 400);
  assert.equal(summary.aiEstimatedCostUsdMonth, 1);
  assert.equal((await usageSummaries(db, ["u1", "u2"], now)).get("u2")!.emailsToday, 0);
});

test("usage limits come from the environment, with safe defaults and zero to lift a limit", () => {
  const defaults = resolveUsageLimits({});
  assert.equal(defaults.emailDailyLimit, 100);
  assert.equal(defaults.aiChatDailyLimit, 150);
  assert.equal(defaults.aiChatMonthlyLimit, 2000);
  assert.equal(defaults.aiChatMonthlyBudgetUsd, 50);
  assert.equal(defaults.webSearchDailyLimit, 60);
  assert.equal(defaults.aiChatPriceInputUsdPerMTok, undefined);
  const custom = resolveUsageLimits({ EMAIL_DAILY_LIMIT: "0", AI_CHAT_MONTHLY_BUDGET_USD: "12.5", AI_CHAT_DAILY_LIMIT: "abc", AI_CHAT_PRICE_INPUT_USD_PER_MTOK: "0.27" });
  assert.equal(custom.emailDailyLimit, 0);
  assert.equal(custom.aiChatMonthlyBudgetUsd, 12.5);
  assert.equal(custom.aiChatDailyLimit, 150, "an unreadable value keeps the default");
  assert.equal(custom.aiChatPriceInputUsdPerMTok, 0.27);
});
