import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import Fastify, { type FastifyInstance } from "fastify";
import { PrismaClient } from "@prisma/client";
import { formatDocumentDate } from "../domain/documentDate.js";
import { makeDevisRoutes } from "../routes/devis.js";
import { makeFactureRoutes } from "../routes/factures.js";
import { createWithDocumentNumber } from "../utils/documentNumbers.js";

const enabled = process.env.RUN_DB_INTEGRATION === "1";
const integration = enabled ? test : test.skip;
const prisma = new PrismaClient();
const runId = randomUUID().slice(0, 8);
const noMailer = { send: async () => ({ id: null }) };
const fakePdf = async () => Buffer.from("%PDF");
let userId = "";
let clientId = "";
let app: FastifyInstance;

before(async () => {
  if (!enabled) return;
  const user = await prisma.user.create({
    data: {
      email: `conversion-${runId}@integration.test`,
      passwordHash: "integration-only",
      name: "Test Conversion",
      initials: "TC",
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
    data: { userId, name: "Client Conversion", addressLine1: "Rue Cliente 2", postalCode: "1200", city: "Genève", country: "CH" },
  });
  clientId = client.id;
  app = Fastify({ logger: false });
  app.decorate("prisma", prisma);
  app.addHook("onRequest", async (request) => { (request as any).user = { userId }; });
  await app.register(makeDevisRoutes(noMailer, fakePdf), { prefix: "/api/devis" });
  await app.register(makeFactureRoutes(fakePdf, noMailer as any), { prefix: "/api/factures" });
});

after(async () => {
  if (app) await app.close();
  await prisma.$disconnect();
});

const QUOTE_LINES = [
  { label: "Atelier", description: "Deux jours sur site", quantityMilli: 2000, unitPriceCts: 50000, unit: "day", vatRateCode: "CH_STANDARD", vatRatePpm: 81000 },
  { label: "Suivi", description: null, quantityMilli: 1500, unitPriceCts: 12000, unit: "hour", vatRateCode: "CH_REDUCED", vatRatePpm: 26000 },
  { label: "Forfait", description: "Frais", quantityMilli: 1000, unitPriceCts: 8000, unit: null, vatRateCode: null, vatRatePpm: null },
];

async function createQuote(status: "DRAFT" | "SENT" | "ACCEPTED", extra: Record<string, unknown> = {}) {
  return createWithDocumentNumber({
    prisma,
    userId,
    prefix: "D",
    // Les lignes d'un devis ne s'écrivent que sur un brouillon (garde-fou en
    // base) : le statut vient ensuite, comme dans l'application.
    create: async (tx, number) => {
      const quote = await tx.devis.create({
        data: {
          userId,
          clientId,
          number,
          status: "DRAFT",
          amountCts: 126000,
          currency: "EUR",
          date: "02 jan. 2026",
          payment: "Virement à 30 jours",
          legal: "Mentions du devis",
          subtitle: "Refonte",
          showSubtitle: true,
          lines: { create: QUOTE_LINES },
          ...extra,
        },
      });
      return status === "DRAFT" ? quote : tx.devis.update({ where: { id: quote.id }, data: { status } });
    },
  });
}

const lineShape = (l: any) => ({
  label: l.label,
  description: l.description,
  quantityMilli: l.quantityMilli,
  unitPriceCts: l.unitPriceCts,
  unit: l.unit,
  vatRateCode: l.vatRateCode,
  vatRatePpm: l.vatRatePpm,
});

integration("bulk conversion copies every line field, currency and content, dated on conversion day", async () => {
  const devis = await createQuote("ACCEPTED");
  const before = new Date();
  const response = await app.inject({ method: "POST", url: "/api/devis/bulk/convert", payload: { ids: [devis.id] } });
  assert.equal(response.statusCode, 200);
  const [result] = JSON.parse(response.body).results;
  assert.equal(result.success, true);

  const facture = await prisma.facture.findUniqueOrThrow({
    where: { id: result.facture.id },
    include: { lines: { orderBy: { id: "asc" } } },
  });
  assert.equal(facture.status, "DRAFT");
  assert.equal(facture.issuedAt, null);
  assert.equal(facture.devisId, devis.id);
  assert.equal(facture.currency, "EUR");
  assert.equal(facture.amountCts, 126000);
  assert.equal(facture.payment, "Virement à 30 jours");
  assert.equal(facture.legal, "Mentions du devis");
  assert.equal(facture.subtitle, "Refonte");
  assert.equal(facture.showSubtitle, true);
  assert.deepEqual(facture.lines.map(lineShape), QUOTE_LINES);

  // Date de facture = jour de conversion, pas la date du devis.
  assert.equal(facture.date, formatDocumentDate(new Date()));
  assert.ok(facture.issueDate && facture.issueDate >= new Date(before.getTime() - 1000));

  const events = await prisma.documentEvent.findMany({ where: { factureId: facture.id } });
  assert.deepEqual(events.map((e) => e.type), ["CREATED"]);

  // La réponse API expose les mêmes lignes (unité et taux compris).
  assert.deepEqual(
    result.facture.lines.map((l: any) => [l.label, l.unit, l.vatRateCode]),
    QUOTE_LINES.map((l) => [l.label, l.unit, l.vatRateCode]),
  );
});

integration("bulk conversion refuses non-accepted and already converted quotes", async () => {
  const sent = await createQuote("SENT");
  const accepted = await createQuote("ACCEPTED");
  const first = await app.inject({ method: "POST", url: "/api/devis/bulk/convert", payload: { ids: [accepted.id] } });
  assert.equal(JSON.parse(first.body).results[0].success, true);

  const response = await app.inject({ method: "POST", url: "/api/devis/bulk/convert", payload: { ids: [sent.id, accepted.id] } });
  const results = JSON.parse(response.body).results;
  assert.equal(results.find((r: any) => r.devisId === sent.id).success, false);
  const again = results.find((r: any) => r.devisId === accepted.id);
  assert.equal(again.success, false);
  assert.equal(again.error, "Ce devis est déjà lié à une facture");
  assert.equal(await prisma.facture.count({ where: { devisId: { in: [sent.id, accepted.id] } } }), 1);
});

integration("concurrent conversions of the same quote create exactly one invoice", async () => {
  const devis = await createQuote("ACCEPTED");
  const responses = await Promise.all(Array.from({ length: 4 }, () =>
    app.inject({ method: "POST", url: "/api/devis/bulk/convert", payload: { ids: [devis.id] } })));
  const results = responses.map((r) => JSON.parse(r.body).results[0]);
  assert.equal(results.filter((r) => r.success).length, 1);
  for (const r of results.filter((r) => !r.success)) {
    assert.equal(r.error, "Ce devis est déjà lié à une facture");
  }
  assert.equal(await prisma.facture.count({ where: { devisId: devis.id } }), 1);
});

integration("an invoice can only be linked to an accepted quote", async () => {
  const sent = await createQuote("SENT");
  const accepted = await createQuote("ACCEPTED");
  const body = (devisId: string) => ({
    status: "brouillon",
    amount: 500,
    clientId,
    devisId,
    date: "08 oct. 2026",
    lines: [{ label: "Atelier", quantity: 1, unitPrice: 500, unit: "day" }],
  });

  const refused = await app.inject({ method: "POST", url: "/api/factures", payload: body(sent.id) });
  assert.equal(refused.statusCode, 409);
  assert.equal(JSON.parse(refused.body).error, "Seul un devis accepté peut être converti en facture.");
  assert.equal(await prisma.facture.count({ where: { devisId: sent.id } }), 0);

  const manual = await app.inject({ method: "POST", url: "/api/factures", payload: { ...body(accepted.id), devisId: null } });
  assert.equal(manual.statusCode, 201);
  const manualFacture = JSON.parse(manual.body);
  const relink = await app.inject({
    method: "PUT",
    url: `/api/factures/${manualFacture.id}`,
    payload: { ...body(sent.id), version: manualFacture.version },
  });
  assert.equal(relink.statusCode, 409);

  const linked = await app.inject({ method: "POST", url: "/api/factures", payload: body(accepted.id) });
  assert.equal(linked.statusCode, 201);
  assert.equal(JSON.parse(linked.body).devisId, accepted.id);
});
