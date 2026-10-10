import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../app.js";
import { hashSessionToken } from "../services/sessions.js";
import { deleteIntegrationTenants } from "./testCleanup.js";

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const runId = randomUUID();
const token = randomBytes(32).toString("base64url");
let app: FastifyInstance | null = null;
let userId = "";
let clientId = "";
let devisId = "";
let factureId = "";

before(async () => {
  if (!enabled) return;
  await prisma.$connect();
  const user = await prisma.user.create({
    data: {
      email: `lot7-${runId}@example.test`, passwordHash: "not-used", name: "Lot Seven", initials: "L7", defaultCurrency: "CHF", emailVerified: true,
    },
  });
  userId = user.id;
  const clients = [];
  for (let i = 0; i < 4; i += 1) {
    clients.push(await prisma.client.create({
      data: { userId, name: `Paged client ${i}`, createdAt: new Date(Date.UTC(2026, 0, i + 1)) },
    }));
  }
  clientId = clients[0].id;
  const devis = await prisma.devis.create({
    data: {
      userId, clientId, number: `D-L7-${runId.slice(0, 8)}`, status: "DRAFT", amountCts: 10000,
      lines: { create: [{ label: "Initial quote", quantityMilli: 1000, unitPriceCts: 10000 }] },
    },
  });
  devisId = devis.id;
  await prisma.devis.create({
    data: { userId, clientId, number: `D-L7-SENT-${runId.slice(0, 8)}`, status: "SENT", amountCts: 20000 },
  });
  const facture = await prisma.facture.create({
    data: {
      userId, clientId, number: `F-L7-${runId.slice(0, 8)}`, status: "DRAFT", amountCts: 15000,
      lines: { create: [{ label: "Initial invoice", quantityMilli: 1000, unitPriceCts: 15000 }] },
    },
  });
  factureId = facture.id;
  const paidAt = new Date();
  await prisma.facture.create({
    data: {
      userId, clientId, number: `F-L7-PAID-${runId.slice(0, 8)}`, status: "PAID", amountCts: 30000,
      issuedAt: paidAt, paidAt, paymentMethod: "Virement",
      paymentIdempotencyKey: `lot7-payment-${runId}`, paymentPayloadHash: `lot7-${runId}`,
    },
  });
  await prisma.session.create({
    data: { userId, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 60_000) },
  });
  app = buildApp();
  await app.ready();
});

after(async () => {
  if (!enabled) return;
  await app?.close();
  await deleteIntegrationTenants(prisma, userId ? [userId] : []);
  await prisma.$disconnect();
});

function inject(options: any) {
  return app!.inject({ ...options, headers: { cookie: `otabill_session=${token}`, ...options.headers } });
}

test("cursor pages are stable, searchable and do not duplicate rows", { skip: !enabled }, async () => {
  const first = await inject({ method: "GET", url: "/api/clients/page?limit=2" });
  assert.equal(first.statusCode, 200);
  const firstBody = first.json();
  assert.equal(firstBody.items.length, 2);
  assert.ok(firstBody.nextCursor);

  const second = await inject({ method: "GET", url: `/api/clients/page?limit=2&cursor=${encodeURIComponent(firstBody.nextCursor)}` });
  assert.equal(second.statusCode, 200);
  const secondBody = second.json();
  assert.equal(secondBody.items.length, 2);
  assert.equal(new Set([...firstBody.items, ...secondBody.items].map((row) => row.id)).size, 4);

  const searched = await inject({ method: "GET", url: "/api/devis/page?limit=10&search=SENT&status=envoyé" });
  assert.equal(searched.statusCode, 200);
  assert.equal(searched.json().items.length, 1);

  const searchedFirst = await inject({ method: "GET", url: "/api/devis/page?limit=1&search=D-L7" });
  assert.equal(searchedFirst.statusCode, 200);
  assert.ok(searchedFirst.json().nextCursor);
  const searchedSecond = await inject({
    method: "GET",
    url: `/api/devis/page?limit=1&search=D-L7&cursor=${encodeURIComponent(searchedFirst.json().nextCursor)}`,
  });
  assert.equal(searchedSecond.statusCode, 200);
  assert.equal(searchedSecond.json().items.length, 1);
  assert.notEqual(searchedFirst.json().items[0].id, searchedSecond.json().items[0].id);
});

test("dashboard summary aggregates the whole tenant independently from list pages", { skip: !enabled }, async () => {
  const response = await inject({ method: "GET", url: "/api/dashboard/summary" });
  assert.equal(response.statusCode, 200);
  const summary = response.json();
  assert.equal(summary.clientCount, 4);
  assert.equal(summary.paid.count, 1);
  assert.equal(summary.paid.amountCts, 30000);
  assert.equal(summary.monthlyRevenue.reduce((sum: number, month: { amountCts: number }) => sum + month.amountCts, 0), 30000);
  assert.ok(summary.movements.length >= 3);
  // Bloc « À faire » : mêmes définitions que les filtres de liste.
  assert.equal(summary.overdue.count, summary.overdueCount);
  assert.equal(summary.todo.overdueCount, summary.overdueCount);
  assert.ok(Array.isArray(summary.todo.overdue));
  assert.ok(Array.isArray(summary.todo.expiring));
  assert.equal(typeof summary.todo.toInvoiceCount, "number");

  const late = await inject({ method: "GET", url: `/api/factures/page?limit=100&status=${encodeURIComponent("en retard")}` });
  assert.equal(late.statusCode, 200);
  assert.equal(late.json().items.length, summary.overdueCount);
});

const quotePayload = (label: string) => ({
  version: 0, status: "brouillon", amount: 100, clientId,
  lines: [{ label, quantity: 1, unitPrice: 100 }],
});

test("two quote saves with the same version cannot overwrite each other", { skip: !enabled }, async () => {
  const [a, b] = await Promise.all([
    inject({ method: "PUT", url: `/api/devis/${devisId}`, payload: quotePayload("Writer A") }),
    inject({ method: "PUT", url: `/api/devis/${devisId}`, payload: quotePayload("Writer B") }),
  ]);
  assert.deepEqual([a.statusCode, b.statusCode].sort(), [200, 409]);
  assert.equal([a, b].find((response) => response.statusCode === 409)!.json().code, "VERSION_CONFLICT");
  const stored = await prisma.devis.findUniqueOrThrow({ where: { id: devisId }, include: { lines: true } });
  assert.equal(stored.version, 1);
  assert.equal(stored.lines.length, 1);
  assert.ok(["Writer A", "Writer B"].includes(stored.lines[0].label));
});

test("invoice content updates also require and compare their version", { skip: !enabled }, async () => {
  const payload = {
    version: 0, status: "brouillon", amount: 150, clientId,
    lines: [{ label: "Updated invoice", quantity: 1, unitPrice: 150 }],
  };
  const first = await inject({ method: "PUT", url: `/api/factures/${factureId}`, payload });
  const stale = await inject({ method: "PUT", url: `/api/factures/${factureId}`, payload });
  assert.equal(first.statusCode, 200);
  assert.equal(stale.statusCode, 409);
  assert.equal(stale.json().code, "VERSION_CONFLICT");
});

