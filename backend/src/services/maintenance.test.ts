import assert from "node:assert/strict";
import test from "node:test";
import { AI_CONVERSATION_PURGE_DAYS, runMaintenance } from "./maintenance.js";

test("IA-07 maintenance only deletes what is past its announced delay", async () => {
  const calls: Array<{ table: string; where: any }> = [];
  const table = (name: string, count: number) => ({ deleteMany: async ({ where }: any) => { calls.push({ table: name, where }); return { count }; } });
  const prisma = { aiConversation: table("aiConversation", 2), usageCounter: table("usageCounter", 3) };
  const now = new Date("2026-12-15T12:00:00Z");
  const report = await runMaintenance(prisma, now);
  assert.equal(AI_CONVERSATION_PURGE_DAYS, 30);
  assert.deepEqual(report, { conversations: 2, usageCounters: 6 });
  // Seules les conversations supprimées depuis plus de 30 jours partent : une
  // conversation vivante (deletedAt nul) ne satisfait jamais ce filtre.
  assert.deepEqual(calls[0], { table: "aiConversation", where: { deletedAt: { lt: new Date("2026-11-15T12:00:00Z") } } });
  assert.deepEqual(calls[1].where, { period: { startsWith: "w:" }, updatedAt: { lt: new Date("2026-12-13T12:00:00Z") } });
  assert.deepEqual(calls[2].where, { updatedAt: { lt: new Date("2025-11-10T12:00:00Z") } });
});
