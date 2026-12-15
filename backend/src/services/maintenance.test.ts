import assert from "node:assert/strict";
import test from "node:test";
import { config } from "../config.js";
import { AI_CONVERSATION_PURGE_DAYS, runMaintenance } from "./maintenance.js";

type Call = { table: string; op: string; where: any; data?: any };

// Faux prisma : note chaque suppression ou mise à jour et rend un compte fixe.
function recorder(count: number) {
  const calls: Call[] = [];
  const prisma = new Proxy({}, {
    get: (_target, table: string) => ({
      deleteMany: async ({ where }: any) => { calls.push({ table, op: "deleteMany", where }); return { count }; },
      updateMany: async ({ where, data }: any) => { calls.push({ table, op: "updateMany", where, data }); return { count }; },
    }),
  });
  const find = (table: string, op = "deleteMany") => calls.filter((call) => call.table === table && call.op === op);
  return { prisma, calls, find };
}

const NOW = new Date("2026-12-15T12:00:00Z");
const daysBefore = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

test("IA-07 maintenance only deletes what is past its announced delay", async () => {
  const { prisma, find } = recorder(1);
  const report = await runMaintenance(prisma, NOW);
  assert.equal(AI_CONVERSATION_PURGE_DAYS, 30);
  assert.equal(report.conversations, 1);
  assert.equal(report.usageCounters, 2);
  // Seules les conversations supprimées depuis plus de 30 jours partent : une
  // conversation vivante (deletedAt nul) ne satisfait jamais ce filtre.
  assert.deepEqual(find("aiConversation").map((call) => call.where), [{ deletedAt: { lt: daysBefore(30) } }]);
  assert.deepEqual(find("usageCounter").map((call) => call.where), [
    { period: { startsWith: "w:" }, updatedAt: { lt: daysBefore(2) } },
    { updatedAt: { lt: daysBefore(400) } },
  ]);
});

test("IA-04 maintenance closes connections past their maximum age and clears dead sessions, links and tokens", async () => {
  const { prisma, find, calls } = recorder(1);
  const report = await runMaintenance(prisma, NOW);

  // Une session vivante (échéance future, non révoquée, plus jeune que l'âge
  // maximal) ne satisfait aucune des trois branches.
  const week = daysBefore(7);
  assert.deepEqual(find("session")[0].where, { OR: [
    { expiresAt: { lt: week } },
    { revokedAt: { lt: week } },
    { createdAt: { lt: new Date(week.getTime() - config.sessionMaxAgeSeconds * 1000) } },
  ] });
  assert.deepEqual(find("emailVerificationToken")[0].where, { expiresAt: { lt: week } });
  assert.deepEqual(find("passwordResetToken")[0].where, { expiresAt: { lt: week } });

  // Autorisation plus vieille que la durée maximale : révoquée, pas supprimée
  // tout de suite (elle reste trente jours pour l'historique).
  const expired = find("oAuthGrant", "updateMany")[0];
  assert.deepEqual(expired.where, { revokedAt: null, createdAt: { lt: daysBefore(config.oauthGrantMaxAgeDays) } });
  assert.deepEqual(expired.data, { revokedAt: NOW });
  assert.deepEqual(find("oAuthGrant")[0].where, { revokedAt: { lt: daysBefore(30) } });

  const day = daysBefore(1);
  assert.deepEqual(find("oAuthToken")[0].where, { OR: [
    { refreshExpiresAt: { lt: day } }, { rotatedAt: { lt: day } }, { grant: { revokedAt: { not: null } } },
  ] });
  // La paire gardée pour le rejeu est effacée cinq minutes après la rotation.
  const sealed = find("oAuthToken", "updateMany")[0];
  assert.deepEqual(sealed.where, { replayCipher: { not: null }, rotatedAt: { lt: new Date(NOW.getTime() - 5 * 60_000) } });
  assert.deepEqual(sealed.data, { replayCipher: null });
  assert.deepEqual(find("oAuthAuthorizationCode")[0].where, { expiresAt: { lt: day } });
  assert.deepEqual(find("oAuthClient")[0].where, { createdAt: { lt: daysBefore(30) }, grants: { none: {} }, codes: { none: {} } });

  // La fermeture des autorisations précède la suppression de leurs jetons.
  const order = calls.map((call) => `${call.table}.${call.op}`);
  assert.ok(order.indexOf("oAuthGrant.updateMany") < order.indexOf("oAuthToken.deleteMany"));
  assert.deepEqual(report, { conversations: 1, usageCounters: 2, sessions: 1, authTokens: 2, oauthGrantsExpired: 1, oauthRows: 5 });
});
