import assert from "node:assert/strict";
import test from "node:test";
import { FREE_ATTEMPTS, lockDurationMs, loginThrottleKey, MAX_LOCK_MS, recordLoginFailure, loginLockRemainingMs } from "./loginThrottle.js";

function memoryStore() {
  const rows = new Map<string, any>();
  return {
    rows,
    loginThrottle: {
      findUnique: async ({ where }: any) => rows.get(where.emailHash) ?? null,
      upsert: async ({ where, create, update }: any) => {
        const row = { ...(rows.get(where.emailHash) ?? create), ...update };
        rows.set(where.emailHash, row);
        return row;
      },
      deleteMany: async ({ where }: any) => {
        for (const [key, row] of rows) {
          if (where.emailHash ? key === where.emailHash : row.updatedAt < where.updatedAt.lt) rows.delete(key);
        }
        return { count: 0 };
      },
    },
  };
}

test("le délai double à chaque échec au-delà du seuil, jusqu'au plafond", () => {
  assert.equal(lockDurationMs(FREE_ATTEMPTS - 1), 0);
  assert.equal(lockDurationMs(FREE_ATTEMPTS), 30_000);
  assert.equal(lockDurationMs(FREE_ATTEMPTS + 1), 60_000);
  assert.equal(lockDurationMs(FREE_ATTEMPTS + 2), 120_000);
  assert.equal(lockDurationMs(FREE_ATTEMPTS + 20), MAX_LOCK_MS);
});

test("la clé ne dépend ni de la casse ni des espaces, et ne contient pas l'adresse", () => {
  assert.equal(loginThrottleKey(" Hello@Example.com "), loginThrottleKey("hello@example.com"));
  assert.doesNotMatch(loginThrottleKey("hello@example.com"), /hello/);
});

test("un compteur ancien repart de zéro, et les lignes de plus d'un jour sont purgées", async () => {
  const store = memoryStore();
  const start = new Date("2026-12-15T08:00:00Z");
  for (let i = 0; i < FREE_ATTEMPTS; i += 1) {
    await recordLoginFailure(store, "a@example.com", new Date(start.getTime() + i * 1000));
    store.rows.get(loginThrottleKey("a@example.com")).updatedAt = new Date(start.getTime() + i * 1000);
  }
  assert.equal(await loginLockRemainingMs(store, "a@example.com", new Date(start.getTime() + 5000)), 30_000 - 1000);

  // Deux heures plus tard : un nouvel échec est le premier d'une nouvelle série.
  const later = new Date(start.getTime() + 2 * 60 * 60_000);
  await recordLoginFailure(store, "a@example.com", later);
  const row = store.rows.get(loginThrottleKey("a@example.com"));
  assert.equal(row.failures, 1);
  assert.equal(row.lockedUntil, null);

  row.updatedAt = later;
  await recordLoginFailure(store, "b@example.com", new Date(later.getTime() + 25 * 60 * 60_000));
  assert.equal(store.rows.has(loginThrottleKey("a@example.com")), false);
});
