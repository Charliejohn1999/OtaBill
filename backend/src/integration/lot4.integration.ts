import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import { reserveCreditNote, finalizeCreditedInvoice } from "../domain/credits.js";
import { issueFactureIfNeeded } from "../domain/issuance.js";
import { recordFullPayment } from "../domain/payments.js";
import { InvalidStatusTransitionError } from "../domain/status.js";
import { transitionDocumentStatus } from "../domain/statusCommands.js";
import { createWithDocumentNumber } from "../utils/documentNumbers.js";

const enabled = process.env.RUN_DB_INTEGRATION === "1";
const integration = enabled ? test : test.skip;
const prisma = new PrismaClient();
const runId = randomUUID().slice(0, 8);
let userId = "";
let clientId = "";

before(async () => {
  if (!enabled) return;
  const user = await prisma.user.create({
    data: {
      email: `lot4-${runId}@integration.test`, passwordHash: "integration", name: "Lot 4", initials: "L4",
      company: "OtaBill Finance", address: "Rue Test 1", postalCode: "1000", city: "Lausanne",
      country: "CH", countryCode: "CH", vatRegime: "FRANCHISE", defaultCurrency: "CHF",
      iban: "CH9300762011623852957",
    },
  });
  userId = user.id;
  clientId = (await prisma.client.create({
    data: { userId, name: "Client Lot 4", email: "finance@example.test", addressLine1: "Rue 2", postalCode: "1200", city: "Genève", country: "CH" },
  })).id;
});

after(async () => {
  if (enabled && userId) await prisma.user.delete({ where: { id: userId } }).catch(() => undefined);
  await prisma.$disconnect();
});

async function createIssued(amountCts: number, year: number) {
  const draft = await createWithDocumentNumber({
    prisma, userId, prefix: "F", now: new Date(`${year}-01-02T00:00:00Z`),
    create: (tx, number) => tx.facture.create({
      data: {
        userId, clientId, number, amountCts, currency: "CHF", status: "DRAFT", issueDate: new Date(`${year}-01-02T00:00:00Z`),
        lines: { create: [{ label: "Prestation", quantityMilli: 1000, unitPriceCts: amountCts }] },
      },
    }),
  });
  return issueFactureIfNeeded(prisma, userId, draft.id, async () => Buffer.from(`%PDF-lot4-${draft.id}`));
}

integration("issuance and full payment are atomic, versioned, and idempotent", async () => {
  const issued = await createIssued(50000, 2032);
  assert.equal(issued.status, "ISSUED");
  assert.equal(issued.version, 1);
  assert.equal(await prisma.documentEvent.count({ where: { factureId: issued.id, type: "ISSUED" } }), 1);

  const key = `payment-integration-${runId}`;
  const args = { userId, factureId: issued.id, idempotencyKey: key, paidAt: new Date("2032-01-10T12:00:00Z"), paymentMethod: "Virement", expectedVersion: 1 };
  const first = await recordFullPayment(prisma, args);
  const replay = await recordFullPayment(prisma, args);
  assert.equal(first?.facture.status, "PAID");
  assert.equal(replay?.replayed, true);
  assert.equal(await prisma.documentEvent.count({ where: { factureId: issued.id, type: "PAID" } }), 1);
  await assert.rejects(recordFullPayment(prisma, {
    ...args,
    idempotencyKey: `payment-other-${runId}`,
  }), /déjà entièrement réglée/);
  await assert.rejects(
    transitionDocumentStatus(prisma, { userId, kind: "facture", id: issued.id, to: "SENT" }),
    (error: any) => error instanceof InvalidStatusTransitionError,
  );
});

integration("concurrent cumulative credits never exceed the original invoice", async () => {
  const original = await createIssued(10000, 2033);
  const line7000 = [{ label: "Avoir 70%", quantityMilli: 1000, unitPriceCts: -7000, unit: null, vatRateCode: "ZERO", vatRatePpm: 0 }];
  const attempts = await Promise.allSettled([
    reserveCreditNote(prisma, { userId, originalId: original.id, idempotencyKey: `credit-a-${runId}-0001`, amountCts: -7000, lines: line7000 }),
    reserveCreditNote(prisma, { userId, originalId: original.id, idempotencyKey: `credit-b-${runId}-0002`, amountCts: -7000, lines: line7000 }),
  ]);
  assert.equal(attempts.filter(result => result.status === "fulfilled").length, 1);
  const reserved = attempts.find(result => result.status === "fulfilled") as PromiseFulfilledResult<any>;
  const firstCredit = await issueFactureIfNeeded(prisma, userId, reserved.value.credit.id, async () => Buffer.from("%PDF-credit-7000"), "system");
  assert.equal(firstCredit.status, "ISSUED");
  await assert.rejects(
    transitionDocumentStatus(prisma, { userId, kind: "facture", id: firstCredit.id, to: "PAID" }),
    (error: any) => error instanceof InvalidStatusTransitionError,
  );
  await assert.rejects(
    transitionDocumentStatus(prisma, { userId, kind: "facture", id: firstCredit.id, to: "OVERDUE" }),
    (error: any) => error instanceof InvalidStatusTransitionError,
  );
  assert.equal(Math.abs(Number((await prisma.facture.aggregate({ where: { relatedFactureId: original.id }, _sum: { amountCts: true } }))._sum.amountCts)), 7000);

  const finalKey = `credit-final-${runId}-0003`;
  const finalReservation = await reserveCreditNote(prisma, {
    userId, originalId: original.id, idempotencyKey: finalKey, amountCts: -3000,
    lines: [{ label: "Solde avoir", quantityMilli: 1000, unitPriceCts: -3000, unit: null, vatRateCode: "ZERO", vatRatePpm: 0 }],
  });
  const replay = await reserveCreditNote(prisma, {
    userId, originalId: original.id, idempotencyKey: finalKey, amountCts: -3000,
    lines: [{ label: "Solde avoir", quantityMilli: 1000, unitPriceCts: -3000, unit: null, vatRateCode: "ZERO", vatRatePpm: 0 }],
  });
  assert.equal(replay?.replayed, true);
  await issueFactureIfNeeded(prisma, userId, finalReservation!.credit.id, async () => Buffer.from("%PDF-credit-3000"), "system");
  const finalized = await finalizeCreditedInvoice(prisma, userId, original.id);
  assert.equal(finalized?.status, "CANCELLED");
  assert.equal(Math.abs(Number((await prisma.facture.aggregate({ where: { relatedFactureId: original.id }, _sum: { amountCts: true } }))._sum.amountCts)), 10000);
});
