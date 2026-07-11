import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import {
  createWithDocumentNumber,
  DocumentNumberCollisionError,
  formatDocumentNumber,
  uniqueConstraintFields,
} from "./documentNumbers.js";

function p2002(target: string[]) {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
    meta: { target },
  });
}

function fakePrisma(maximums: number[]) {
  let transaction = 0;
  return {
    async $transaction<T>(fn: (tx: any) => Promise<T>) {
      const maximum = maximums[Math.min(transaction, maximums.length - 1)] ?? 0;
      transaction += 1;
      let query = 0;
      const tx = {
        async $queryRaw() {
          query += 1;
          return [{ lastValue: query === 1 ? maximum : maximum + 1 }];
        },
      };
      return fn(tx);
    },
  } as any;
}

test("uniqueConstraintFields returns the Prisma P2002 target", () => {
  assert.deepEqual(uniqueConstraintFields(p2002(["userId", "number"])), ["userId", "number"]);
});

test("formatDocumentNumber keeps a stable UTC year/prefix format", () => {
  assert.equal(formatDocumentNumber("F", 2026, 7), "F-2026-0007");
  assert.equal(formatDocumentNumber("A", 2026, 10_001), "A-2026-10001");
});

test("createWithDocumentNumber reserves and creates in the same transaction", async () => {
  const created = await createWithDocumentNumber({
    prisma: fakePrisma([2]),
    userId: "user-a",
    prefix: "D",
    now: new Date("2026-07-12T00:00:00Z"),
    create: async (_tx, number) => ({ number }),
  });

  assert.equal(created.number, "D-2026-0003");
});

test("createWithDocumentNumber retries the whole transaction after a late unique collision", async () => {
  let attempts = 0;
  const created = await createWithDocumentNumber({
    prisma: fakePrisma([1, 2]),
    userId: "user-a",
    prefix: "D",
    now: new Date("2026-07-12T00:00:00Z"),
    create: async (_tx, number) => {
      attempts += 1;
      if (attempts === 1) throw p2002(["userId", "number"]);
      return { number };
    },
  });

  assert.equal(attempts, 2);
  assert.equal(created.number, "D-2026-0003");
});

test("createWithDocumentNumber fails cleanly after repeated number collisions", async () => {
  await assert.rejects(
    createWithDocumentNumber({
      prisma: fakePrisma([1, 2, 3, 4, 5]),
      userId: "user-a",
      prefix: "F",
      now: new Date("2026-07-12T00:00:00Z"),
      create: async () => {
        throw p2002(["userId", "number"]);
      },
    }),
    DocumentNumberCollisionError,
  );
});
