import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import {
  createWithDocumentNumber,
  DocumentNumberCollisionError,
  uniqueConstraintFields,
} from "./documentNumbers.js";

function p2002(target: string[]) {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
    meta: { target },
  });
}

function delegate(numbers: string[]) {
  return {
    async findFirst() {
      const latest = [...numbers].sort().at(-1);
      return latest ? { number: latest } : null;
    },
  };
}

test("uniqueConstraintFields returns the Prisma P2002 target", () => {
  assert.deepEqual(uniqueConstraintFields(p2002(["userId", "number"])), ["userId", "number"]);
});

test("createWithDocumentNumber generates the next per-user devis number", async () => {
  const year = new Date().getFullYear();
  const created = await createWithDocumentNumber({
    delegate: delegate([`D-${year}-0001`, `D-${year}-0002`]),
    userId: "user-a",
    prefix: "D",
    create: async (number) => ({ number }),
  });

  assert.equal(created.number, `D-${year}-0003`);
});

test("createWithDocumentNumber retries a number collision", async () => {
  const year = new Date().getFullYear();
  const numbers = [`D-${year}-0001`];
  let attempts = 0;

  const created = await createWithDocumentNumber({
    delegate: delegate(numbers),
    userId: "user-a",
    prefix: "D",
    create: async (number) => {
      attempts += 1;
      if (attempts === 1) {
        numbers.push(number);
        throw p2002(["userId", "number"]);
      }
      numbers.push(number);
      return { number };
    },
  });

  assert.equal(attempts, 2);
  assert.equal(created.number, `D-${year}-0003`);
});

test("createWithDocumentNumber fails cleanly after repeated number collisions", async () => {
  const year = new Date().getFullYear();
  await assert.rejects(
    createWithDocumentNumber({
      delegate: delegate([`F-${year}-0001`]),
      userId: "user-a",
      prefix: "F",
      create: async () => {
        throw p2002(["userId", "number"]);
      },
    }),
    DocumentNumberCollisionError,
  );
});
