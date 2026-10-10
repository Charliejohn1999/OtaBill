import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test, { before, after } from "node:test";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "../app.js";
import { hashSessionToken } from "../services/sessions.js";
import { deleteIntegrationTenants } from "./testCleanup.js";
import { issueFactureIfNeeded } from "../domain/issuance.js";
import { recordFullPayment } from "../domain/payments.js";
import { runOtarieTool } from "../services/otarie/tools.js";
import { overrideOtarieModelTurn } from "../routes/aiChat.js";

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const token = randomBytes(32).toString("base64url");
let app: ReturnType<typeof buildApp>;
let userId = "", clientId = "";
const runId = randomUUID();
const inject = (options: any) => app.inject({ ...options, headers: { cookie: `otabill_session=${token}`, ...options.headers } });

before(async () => {
  if (!enabled) return;
  const user = await prisma.user.create({ data: {
    email: `audit-${runId}@example.test`, passwordHash: "unused", emailVerified: true,
    name: "Audit", initials: "AU", company: "Audit SA", address: "Rue du Test 1", postalCode: "1000",
    city: "Lausanne", country: "CH", countryCode: "CH", vatRegime: "FRANCHISE", defaultCurrency: "CHF",
    iban: "CH9300762011623852957",
  } });
  userId = user.id;
  clientId = (await prisma.client.create({ data: { userId, name: "Client audit", addressLine1: "Rue du Test 2", postalCode: "1200", city: "Genève", country: "CH" } })).id;
  await prisma.session.create({ data: { userId, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 3_600_000) } });
  app = buildApp(); await app.ready();
});
after(async () => {
  if (!enabled) return;
  overrideOtarieModelTurn(null);
  await app.close(); await deleteIntegrationTenants(prisma, [userId]); await prisma.$disconnect();
});

async function draft(amountCts = 10000, currency = "CHF", unit = "hour") {
  return prisma.facture.create({ data: { userId, clientId, number: `F-${randomUUID()}`, amountCts, currency,
    lines: { create: [{ label: "Conseil audit", unit, quantityMilli: 1000, unitPriceCts: amountCts }] } } });
}

test("issuance freezes one source and rejects a concurrent editor save", { skip: !enabled }, async () => {
  const doc = await draft();
  let started!: () => void, release!: () => void;
  const ready = new Promise<void>((resolve) => { started = resolve; });
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let source: any;
  const issuing = issueFactureIfNeeded(prisma, userId, doc.id, async (input) => {
    source = input; started(); await gate;
    return Buffer.from(`%PDF-${input.facture.amountCts}-${input.user.company}`);
  });
  await ready;
  try {
    const save = await inject({ method: "PUT", url: `/api/factures/${doc.id}`, payload: {
      clientId, version: doc.version, status: "brouillon", amount: 900, lines: [{ label: "Changed", quantity: 1, unitPrice: 900 }],
    } });
    assert.equal(save.statusCode, 409);
    await prisma.user.update({ where: { id: userId }, data: { company: "Modified during render" } });
    assert.equal(source.user.company, "Audit SA");
  } finally { release(); }
  const issued = await issuing;
  assert.equal(issued.amountCts, 10000);
  assert.equal(issued.snapshot.emitter.company, "Audit SA");
  const artifact = await prisma.factureArtifact.findUniqueOrThrow({ where: { factureId: doc.id } });
  assert.equal(Buffer.from(artifact.pdf).toString(), "%PDF-10000-Audit SA");
});

test("currency summaries, partial credits and full net settlement agree", { skip: !enabled }, async () => {
  const original = await draft(20000, "EUR");
  await issueFactureIfNeeded(prisma, userId, original.id, async () => Buffer.from("%PDF-audit"));
  const credit = await prisma.facture.create({ data: { userId, clientId, number: `A-${randomUUID()}`, kind: "CREDIT_NOTE",
    relatedFactureId: original.id, currency: "EUR", amountCts: -5000,
    lines: { create: [{ label: "Correction", quantityMilli: 1000, unitPriceCts: -5000 }] } } });
  await issueFactureIfNeeded(prisma, userId, credit.id, async () => Buffer.from("%PDF-credit"));
  const summary = (await inject({ method: "GET", url: "/api/dashboard/summary" })).json();
  assert.equal(summary.currency, "CHF");
  assert.equal(summary.byCurrency.EUR.unpaid.amountCts, 15000);
  const serialized = (await inject({ method: "GET", url: `/api/factures/${original.id}` })).json();
  assert.equal(serialized.amount, 200);
  assert.equal(serialized.outstandingAmount, 150);
  await recordFullPayment(prisma, { userId, factureId: original.id, idempotencyKey: randomUUID(), paidAt: new Date(), paymentMethod: "Virement" });
  const paid = await prisma.facture.findUniqueOrThrow({ where: { id: original.id } });
  assert.equal(paid.paidAmountCts, 15000);
  const afterPayment = (await inject({ method: "GET", url: "/api/dashboard/summary" })).json();
  assert.equal(afterPayment.byCurrency.EUR.paid.amountCts, 15000);
  assert.equal(afterPayment.byCurrency.EUR.unpaid.amountCts, 0);
});

test("client statistics and document pages include history beyond 50 documents", { skip: !enabled }, async () => {
  const client = await prisma.client.create({ data: { userId, name: "Historical client" } });
  await prisma.devis.createMany({ data: Array.from({ length: 55 }, (_, i) => ({ userId, clientId: client.id,
    number: `D-${runId}-${i}`, amountCts: 100, currency: "GBP", status: "DRAFT" as const })) });
  const activity = (await inject({ method: "POST", url: "/api/clients/activity", payload: { clientIds: [client.id, "foreign-client"] } })).json();
  assert.equal(activity[client.id].devisCount, 55);
  assert.equal(activity[client.id].openQuotes.GBP, 55);
  assert.equal(activity["foreign-client"], undefined);
  const first = (await inject({ method: "GET", url: `/api/devis/page?clientId=${client.id}&limit=50` })).json();
  assert.equal(first.items.length, 50);
  const second = (await inject({ method: "GET", url: `/api/devis/page?clientId=${client.id}&cursor=${encodeURIComponent(first.nextCursor)}` })).json();
  assert.equal(second.items.length, 5);
  assert.ok([...first.items, ...second.items].every((d: any) => d.clientId === client.id));
});

test("price evidence excludes drafts and keeps units and currencies separate", { skip: !enabled }, async () => {
  await draft(999900, "CHF");
  const daily = await draft(40000, "CHF", "day");
  await issueFactureIfNeeded(prisma, userId, daily.id, async () => Buffer.from("%PDF-daily"));
  const result = await runOtarieTool("search_price_history", { query: "Conseil audit" }, { prisma, userId,
    currency: "CHF", paymentTerms: "30 jours", prompt: "Conseil", now: new Date() });
  assert.equal(result.isError, undefined);
  const evidence = JSON.parse(result.content);
  assert.equal(evidence.currency, "CHF");
  assert.equal(evidence.items.length, 2);
  assert.deepEqual(evidence.items.map((row: any) => row.lastPrice).sort((a: number, b: number) => a - b), [100, 400]);
  assert.ok(evidence.items.every((row: any) => row.timesUsed === 1));
});

test("a concurrent Otarie turn is rejected before calling the model", { skip: !enabled }, async () => {
  const conversation = await prisma.aiConversation.create({ data: { userId, title: "Concurrency" } });
  let started!: () => void, release!: () => void;
  const ready = new Promise<void>((resolve) => { started = resolve; });
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let calls = 0;
  overrideOtarieModelTurn(async () => {
    calls += 1; started(); await gate;
    return { id: "audit", type: "message", role: "assistant", model: "test", content: [{ type: "text", text: "Réponse" }], stop_reason: "end_turn", stop_sequence: null, usage: {} } as never;
  });
  const first = inject({ method: "POST", url: "/api/ai/chat", payload: { conversationId: conversation.id, message: "Bonjour" } }).then((r) => r);
  await ready;
  try {
    const second = await inject({ method: "POST", url: "/api/ai/chat", payload: { conversationId: conversation.id, message: "Encore" } });
    assert.equal(second.statusCode, 409); assert.equal(calls, 1);
  } finally { release(); }
  assert.match((await first).body, /"done"/);
  assert.equal((await prisma.aiConversation.findUniqueOrThrow({ where: { id: conversation.id } })).turnToken, null);
  assert.equal(await prisma.aiMessage.count({ where: { conversationId: conversation.id } }), 2);
  overrideOtarieModelTurn(null);
});
