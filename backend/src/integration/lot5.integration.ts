import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../app.js";
import { hashSessionToken } from "../services/sessions.js";
import { createSessionCookie } from "../utils/sessionCookie.js";

const enabled = process.env.RUN_DB_INTEGRATION === "1";
const integration = enabled ? test : test.skip;
const prisma = new PrismaClient();
const runId = randomUUID().slice(0, 8);
const token = randomBytes(32).toString("base64url");
let app: FastifyInstance | null = null;
let userA = "";
let userB = "";
let clientA = "";
let clientB = "";
let devisB = "";
let factureB = "";
let attachmentB = "";
let draftB = "";
let serviceB = "";

before(async () => {
  if (!enabled) return;
  const users = await Promise.all(["a", "b"].map((suffix) => prisma.user.create({
    data: {
      email: `lot5-${runId}-${suffix}@integration.test`,
      passwordHash: "integration",
      name: `Tenant ${suffix.toUpperCase()}`,
      initials: `T${suffix.toUpperCase()}`,
      emailVerified: true,
      company: `Tenant ${suffix.toUpperCase()} SA`,
      address: "Rue Test 1",
      postalCode: "1000",
      city: "Lausanne",
      country: "CH",
      countryCode: "CH",
      vatRegime: "FRANCHISE",
      defaultCurrency: "CHF",
    },
  })));
  [userA, userB] = users.map((user) => user.id);

  const clients = await Promise.all([userA, userB].map((userId, index) => prisma.client.create({
    data: { userId, name: `Client ${index ? "B" : "A"}`, email: `client-${index}@integration.test` },
  })));
  [clientA, clientB] = clients.map((client) => client.id);

  const devis = await prisma.devis.create({
    data: {
      userId: userB,
      clientId: clientB,
      number: `D-2040-${runId}`,
      status: "DRAFT",
      amountCts: 10000,
      currency: "CHF",
      lines: { create: [{ label: "Secret B", quantityMilli: 1000, unitPriceCts: 10000 }] },
      attachments: { create: [{
        filename: "secret.png",
        mimeType: "image/png",
        size: 8,
        data: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
        storageKey: `postgres/integration-lot5/${runId}`,
      }] },
    },
    include: { attachments: true },
  });
  devisB = devis.id;
  attachmentB = devis.attachments[0].id;

  factureB = (await prisma.facture.create({
    data: {
      userId: userB,
      clientId: clientB,
      number: `F-2040-${runId}`,
      status: "DRAFT",
      amountCts: 20000,
      currency: "CHF",
      lines: { create: [{ label: "Facture secrète B", quantityMilli: 1000, unitPriceCts: 20000 }] },
    },
  })).id;

  draftB = (await prisma.aiDraft.create({
    data: { userId: userB, prompt: "secret B", result: { quote: { lines: [] } }, title: "Secret B", totalAmount: 0 },
  })).id;
  serviceB = (await prisma.lineSuggestion.create({
    data: {
      userId: userB, label: `Secret service ${runId}`, lastPrice: 10, minPrice: 10,
      maxPrice: 10, averagePrice: 10, priceHistory: [],
    },
  })).id;

  await Promise.all([
    prisma.documentSettings.create({ data: { userId: userA, primaryColor: "#111111" } }),
    prisma.documentSettings.create({ data: { userId: userB, primaryColor: "#BBBBBB" } }),
    prisma.session.create({
      data: { userId: userA, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    }),
  ]);

  app = buildApp();
  await app.ready();
});

after(async () => {
  if (app) await app.close();
  if (enabled) {
    if (userA) await prisma.user.delete({ where: { id: userA } }).catch(() => undefined);
    if (userB) await prisma.user.delete({ where: { id: userB } }).catch(() => undefined);
  }
  await prisma.$disconnect();
});

function options(method: string, payload?: unknown, headers: Record<string, string> = {}) {
  return {
    method,
    headers: { cookie: createSessionCookie(token), ...headers },
    ...(payload === undefined ? {} : { payload }),
  };
}

async function expectStatus(method: string, url: string, status: number, payload?: unknown, headers?: Record<string, string>) {
  const response = await app!.inject({ url, ...options(method, payload, headers) } as any);
  assert.equal(response.statusCode, status, `${method} ${url}: ${response.body}`);
  assert.equal(response.headers["cache-control"], "private, no-store, max-age=0");
  return response;
}

integration("a real two-tenant API matrix never reads or mutates tenant B from tenant A", async () => {
  const [clients, quotes, invoices] = await Promise.all([
    expectStatus("GET", "/api/clients", 200),
    expectStatus("GET", "/api/devis", 200),
    expectStatus("GET", "/api/factures", 200),
  ]);
  assert.ok(!JSON.stringify([clients.body, quotes.body, invoices.body]).includes(clientB));
  assert.ok(!JSON.stringify([quotes.body, invoices.body]).includes(devisB));
  assert.ok(!JSON.stringify(invoices.body).includes(factureB));

  await expectStatus("GET", `/api/clients/${clientB}`, 404);
  await expectStatus("PUT", `/api/clients/${clientB}`, 404, { name: "Intrusion" });
  await expectStatus("DELETE", `/api/clients/${clientB}`, 404);

  const documentPayload = {
    status: "brouillon",
    amount: 1,
    clientId: clientA,
    lines: [{ label: "Intrusion", quantity: 1, unitPrice: 1 }],
  };
  await expectStatus("GET", `/api/devis/${devisB}`, 404);
  await expectStatus("PUT", `/api/devis/${devisB}`, 404, documentPayload);
  await expectStatus("DELETE", `/api/devis/${devisB}`, 404);
  await expectStatus("GET", `/api/devis/${devisB}/pdf`, 404);
  await expectStatus("POST", `/api/devis/${devisB}/send`, 404, {}, { "idempotency-key": `tenant-send-${runId}-devis` });
  await expectStatus("GET", `/api/devis/${devisB}/emails`, 404);
  await expectStatus("GET", `/api/devis/${devisB}/timeline`, 404);
  await expectStatus("POST", `/api/devis/${devisB}/attachments`, 404, { filename: "x.png", mimeType: "image/png", data: "iVBORw0KGgo=" });
  await expectStatus("GET", `/api/devis/${devisB}/attachments/${attachmentB}`, 404);
  await expectStatus("DELETE", `/api/devis/${devisB}/attachments/${attachmentB}`, 404);

  await expectStatus("GET", `/api/factures/${factureB}`, 404);
  await expectStatus("PUT", `/api/factures/${factureB}`, 404, documentPayload);
  await expectStatus("DELETE", `/api/factures/${factureB}`, 404);
  await expectStatus("POST", `/api/factures/${factureB}/issue`, 404);
  await expectStatus("GET", `/api/factures/${factureB}/pdf`, 404);
  await expectStatus("PATCH", `/api/factures/${factureB}/status`, 404, { status: "envoyée" });
  await expectStatus("POST", `/api/factures/${factureB}/pay`, 404, { paidAt: "2040-01-01", paymentMethod: "Virement" }, { "idempotency-key": `tenant-pay-${runId}-0001` });
  await expectStatus("POST", `/api/factures/${factureB}/avoir`, 404, {}, { "idempotency-key": `tenant-credit-${runId}-01` });
  await expectStatus("POST", `/api/factures/${factureB}/send`, 404, {}, { "idempotency-key": `tenant-send-${runId}-facture` });
  await expectStatus("GET", `/api/factures/${factureB}/emails`, 404);
  await expectStatus("GET", `/api/factures/${factureB}/timeline`, 404);

  await expectStatus("GET", `/api/ai/drafts/${draftB}`, 404);
  await expectStatus("PATCH", `/api/ai/drafts/${draftB}/use`, 404, { devisId: devisB });
  await expectStatus("DELETE", `/api/ai/drafts/${draftB}`, 404);
  await expectStatus("GET", `/api/services/${serviceB}`, 404);
  await expectStatus("PATCH", `/api/services/${serviceB}/favorite`, 404);
  await expectStatus("PATCH", `/api/services/${serviceB}/hide`, 404);
  await expectStatus("DELETE", `/api/services/${serviceB}`, 404);

  const bulkQuote = await expectStatus("PATCH", "/api/devis/bulk/status", 200, { ids: [devisB], status: "envoyé" });
  assert.equal(JSON.parse(bulkQuote.body).count, 0);
  const bulkInvoice = await expectStatus("PATCH", "/api/factures/bulk/status", 200, { ids: [factureB], status: "envoyée" });
  assert.equal(JSON.parse(bulkInvoice.body).count, 0);
  const deleteQuotes = await expectStatus("POST", "/api/devis/bulk/delete", 200, { ids: [devisB] });
  assert.equal(JSON.parse(deleteQuotes.body).deleted, 0);
  const deleteInvoices = await expectStatus("POST", "/api/factures/bulk/delete", 200, { ids: [factureB] });
  assert.equal(JSON.parse(deleteInvoices.body).deleted, 0);

  const settings = await expectStatus("GET", "/api/settings/documents", 200);
  assert.equal(JSON.parse(settings.body).primaryColor, "#111111");
  const search = await expectStatus("GET", "/api/search?q=Secret", 200);
  assert.ok(!search.body.includes("Secret B"));

  assert.equal((await prisma.client.findUnique({ where: { id: clientB } }))?.name, "Client B");
  assert.equal((await prisma.devis.findUnique({ where: { id: devisB } }))?.status, "DRAFT");
  assert.equal((await prisma.facture.findUnique({ where: { id: factureB } }))?.status, "DRAFT");
  assert.equal((await prisma.aiDraft.findUnique({ where: { id: draftB } }))?.status, "draft");
  assert.equal((await prisma.lineSuggestion.findUnique({ where: { id: serviceB } }))?.favorite, false);
});
