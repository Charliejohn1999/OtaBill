import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import Fastify from "fastify";
import { PrismaClient } from "@prisma/client";
import { issueFactureIfNeeded, IssueInProgressError } from "../domain/issuance.js";
import { recordDocumentEvent } from "../domain/documentEvents.js";
import { makeDevisRoutes } from "../routes/devis.js";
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
      email: `lot1-${runId}@integration.test`,
      passwordHash: "integration-only",
      name: "Test Lot 1",
      initials: "T1",
      company: "OtaBill Integration",
      address: "Rue du Test 1",
      postalCode: "1000",
      city: "Lausanne",
      country: "CH",
      countryCode: "CH",
      vatRegime: "FRANCHISE",
      defaultCurrency: "CHF",
      iban: "CH9300762011623852957",
    },
  });
  userId = user.id;
  const client = await prisma.client.create({
    data: {
      userId,
      name: "Client Integration",
      addressLine1: "Rue Cliente 2",
      postalCode: "1200",
      city: "Genève",
      country: "CH",
      email: "client@integration.test",
    },
  });
  clientId = client.id;
});

after(async () => {
  await prisma.$disconnect();
});

integration("migrations expose DocumentEvent and the append-only event can be inserted", async () => {
  const devis = await createWithDocumentNumber({
    prisma,
    userId,
    prefix: "D",
    now: new Date("2026-07-12T00:00:00Z"),
    create: (tx, number) => tx.devis.create({
      data: { userId, clientId, number, amountCts: 10000, status: "DRAFT" },
    }),
  });
  const result = await recordDocumentEvent(prisma, {
    userId,
    docType: "devis",
    docId: devis.id,
    type: "CREATED",
    source: "system",
    dedupeKey: `integration-created:${devis.id}`,
  });
  assert.equal(result.created, true);
  assert.equal(await prisma.documentEvent.count({ where: { devisId: devis.id } }), 1);
});

integration("transactional counters allocate unique sequential numbers under concurrency", async () => {
  const created = await Promise.all(Array.from({ length: 12 }, () => createWithDocumentNumber({
    prisma,
    userId,
    prefix: "F",
    now: new Date("2027-01-02T00:00:00Z"),
    create: (tx, number) => tx.facture.create({
      data: {
        userId,
        clientId,
        number,
        amountCts: 1000,
        status: "DRAFT",
        lines: { create: [{ label: "Test", quantityMilli: 1000, unitPriceCts: 1000 }] },
      },
    }),
  })));
  const numbers = created.map((doc) => doc.number).sort();
  assert.equal(new Set(numbers).size, 12);
  assert.deepEqual(numbers, Array.from({ length: 12 }, (_, index) => `F-2027-${String(index + 1).padStart(4, "0")}`));
});

integration("concurrent emission renders once, freezes an artifact, and is idempotent afterwards", async () => {
  const facture = await createWithDocumentNumber({
    prisma,
    userId,
    prefix: "F",
    now: new Date("2028-01-02T00:00:00Z"),
    create: (tx, number) => tx.facture.create({
      data: {
        userId,
        clientId,
        number,
        amountCts: 25000,
        status: "DRAFT",
        issueDate: new Date("2028-01-02T00:00:00Z"),
        lines: { create: [{ label: "Audit", unit: "hour", quantityMilli: 1000, unitPriceCts: 25000 }] },
      },
    }),
  });

  let renders = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const render = async () => {
    renders += 1;
    await gate;
    return Buffer.from("%PDF-integration-lot1");
  };

  const first = issueFactureIfNeeded(prisma, userId, facture.id, render);
  let firstError: unknown;
  void first.catch((error) => { firstError = error; });
  const renderDeadline = Date.now() + 5000;
  while (renders === 0 && !firstError && Date.now() < renderDeadline) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  if (firstError) throw firstError;
  if (renders === 0) throw new Error("Le renderer PDF n'a pas démarré sous 5 secondes.");
  const second = issueFactureIfNeeded(prisma, userId, facture.id, render);
  release();
  const results = await Promise.allSettled([first, second]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  const rejected = results.find((result) => result.status === "rejected") as PromiseRejectedResult;
  assert.ok(rejected.reason instanceof IssueInProgressError);
  assert.equal(renders, 1);
  assert.equal(await prisma.factureArtifact.count({ where: { factureId: facture.id } }), 1);

  const again = await issueFactureIfNeeded(prisma, userId, facture.id, render);
  assert.ok(again?.issuedAt);
  assert.equal(renders, 1);

  await assert.rejects(
    prisma.facture.update({ where: { id: facture.id }, data: { amountCts: 1 } }),
  );
  await assert.rejects(
    prisma.factureLine.deleteMany({ where: { factureId: facture.id } }),
  );
});

integration("accepted quote conversion creates exactly one draft invoice", async () => {
  const devis = await createWithDocumentNumber({
    prisma,
    userId,
    prefix: "D",
    now: new Date("2029-01-02T00:00:00Z"),
    // Les lignes d'un devis ne s'écrivent que sur un brouillon (garde-fou en
    // base) : le statut vient ensuite, comme dans l'application.
    create: async (tx, number) => {
      const quote = await tx.devis.create({
        data: {
          userId,
          clientId,
          number,
          amountCts: 40000,
          status: "DRAFT",
          lines: { create: [{ label: "Conversion", quantityMilli: 1000, unitPriceCts: 40000 }] },
        },
      });
      return tx.devis.update({ where: { id: quote.id }, data: { status: "ACCEPTED" } });
    },
  });
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma);
  app.addHook("onRequest", async (request) => { (request as any).user = { userId }; });
  await app.register(makeDevisRoutes({ send: async () => ({ id: null }) }, async () => Buffer.from("%PDF")), { prefix: "/api/devis" });
  try {
    const response = await app.inject({
      method: "POST",
      url: "/api/devis/bulk/convert",
      payload: { ids: [devis.id] },
    });
    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body);
    assert.equal(body.results[0].success, true);
    assert.equal(body.results[0].facture.status, "brouillon");
    const linked = await prisma.facture.findMany({ where: { devisId: devis.id } });
    assert.equal(linked.length, 1);
    assert.equal(linked[0].status, "DRAFT");
    assert.equal(linked[0].issuedAt, null);
  } finally {
    await app.close();
  }
});
