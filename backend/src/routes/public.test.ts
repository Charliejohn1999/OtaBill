import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { makePublicRoutes } from "./public.js";
import { hashPublicToken } from "../domain/publicToken.js";

const TOKEN = "tok-abc";
const FROZEN_SHA = "a".repeat(64);

function baseDevis(over: Record<string, unknown> = {}) {
  return {
    id: "dev-1", number: "D-2026-0007", status: "SENT", userId: "u1",
    date: "10 juil. 2026", issueDate: new Date(), payment: "À réception",
    validityMode: "ONE_MONTH", validityDate: null, createdAt: new Date(),
    firstViewedAt: null, subtitle: null, showSubtitle: false,
    acceptance: null as any,
    artifact: { sha256: FROZEN_SHA, pdf: Buffer.from("%PDF-frozen"), sizeBytes: 11 },
    client: { name: "Client A" },
    lines: [{ label: "Design", description: null, quantityMilli: 1000, unitPriceCts: 120000, unit: "hour", vatRatePpm: null }],
    ...over,
  };
}

// Un token public actif pointant vers le devis.
function tokenRecord(over: Record<string, unknown> = {}) {
  return { docType: "devis", devisId: "dev-1", factureId: null, revokedAt: null, expiresAt: null, ...over };
}

function buildApp(devis: any, token: any = tokenRecord()) {
  const state: any = { devis, events: [], dedupe: new Set<string>(), acceptance: null, viewCount: 0, token };
  const prisma: any = {
    publicDocumentToken: {
      findUnique: async ({ where }: any) => (where.tokenHash === hashPublicToken(TOKEN) ? state.token : null),
    },
    devis: {
      findUnique: async ({ where }: any) => (where.id === "dev-1" ? { ...state.devis, acceptance: state.acceptance } : null),
      update: async ({ data }: any) => {
        if (data.status) state.devis.status = data.status;
        if (data.viewCount) { state.viewCount += 1; state.devis.firstViewedAt = state.devis.firstViewedAt ?? data.firstViewedAt; }
        return state.devis;
      },
    },
    facture: { findUnique: async () => null },
    factureArtifact: { findFirst: async () => null },
    devisArtifact: { upsert: async ({ create }: any) => ({ sha256: create.sha256, pdf: create.pdf, sizeBytes: create.sizeBytes }) },
    user: { findUnique: async () => ({ id: "u1", name: "Alex", company: "Studio", email: "alex@studio.test", defaultCurrency: "CHF", address: "Rue 1", postalCode: "1000", city: "Lausanne", country: "CH" }) },
    documentEvent: {
      create: async ({ data }: any) => {
        if (data.dedupeKey && state.dedupe.has(data.dedupeKey)) { const e: any = new Error("dup"); e.code = "P2002"; throw e; }
        if (data.dedupeKey) state.dedupe.add(data.dedupeKey);
        state.events.push(data);
        return data;
      },
    },
    devisAcceptance: {
      create: async ({ data }: any) => {
        if (state.acceptance) { const e: any = new Error("dup"); e.code = "P2002"; throw e; }
        state.acceptance = { ...data, acceptedAt: data.acceptedAt ?? new Date() };
        return state.acceptance;
      },
      findUnique: async () => state.acceptance,
    },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma as any);
  app.register(makePublicRoutes(async () => ({ buffer: Buffer.from("%PDF-render"), filename: "D-2026-0007.pdf" })), { prefix: "/api/public" });
  return { app, state };
}

test("an unknown token returns 404", async () => {
  const { app } = buildApp(baseDevis());
  await app.ready();
  assert.equal((await app.inject({ method: "GET", url: "/api/public/documents/nope" })).statusCode, 404);
  await app.close();
});

test("a revoked token is refused (404)", async () => {
  const { app } = buildApp(baseDevis(), tokenRecord({ revokedAt: new Date() }));
  await app.ready();
  assert.equal((await app.inject({ method: "GET", url: `/api/public/documents/${TOKEN}` })).statusCode, 404);
  await app.close();
});

test("an expired token is refused (404)", async () => {
  const { app } = buildApp(baseDevis(), tokenRecord({ expiresAt: new Date(Date.now() - 1000) }));
  await app.ready();
  assert.equal((await app.inject({ method: "GET", url: `/api/public/documents/${TOKEN}` })).statusCode, 404);
  await app.close();
});

test("the token is matched by hash (never stored in clear)", async () => {
  const { app } = buildApp(baseDevis());
  await app.ready();
  const res = await app.inject({ method: "GET", url: `/api/public/documents/${TOKEN}` });
  assert.equal(res.statusCode, 200);
  assert.equal(JSON.parse(res.body).number, "D-2026-0007");
  await app.close();
});

test("repeated views record only ONE VIEWED business event", async () => {
  const { app, state } = buildApp(baseDevis());
  await app.ready();
  for (let i = 0; i < 10; i += 1) await app.inject({ method: "GET", url: `/api/public/documents/${TOKEN}` });
  assert.equal(state.events.filter((e: any) => e.type === "VIEWED").length, 1);
  assert.equal(state.viewCount, 10);
  await app.close();
});

test("accepting references the frozen artifact by hash (no byte duplication)", async () => {
  const { app, state } = buildApp(baseDevis());
  await app.ready();
  const res = await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { signerName: "Jean Client", accept: true } });
  assert.equal(res.statusCode, 200);
  assert.equal(state.devis.status, "ACCEPTED");
  assert.equal(state.acceptance.sha256, FROZEN_SHA);
  assert.equal(state.acceptance.pdf, undefined);
  assert.equal(state.events.filter((e: any) => e.type === "ACCEPTED").length, 1);
  await app.close();
});

test("a second acceptance is idempotent", async () => {
  const { app, state } = buildApp(baseDevis());
  await app.ready();
  await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { signerName: "Jean Client", accept: true } });
  const res2 = await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { signerName: "Autre", accept: true } });
  assert.equal(JSON.parse(res2.body).alreadyAccepted, true);
  assert.equal(state.acceptance.signerName, "Jean Client");
  assert.equal(state.events.filter((e: any) => e.type === "ACCEPTED").length, 1);
  await app.close();
});

test("an expired devis cannot be accepted", async () => {
  const old = new Date(); old.setMonth(old.getMonth() - 3);
  const { app } = buildApp(baseDevis({ issueDate: old }));
  await app.ready();
  assert.equal((await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { signerName: "Jean Client", accept: true } })).statusCode, 410);
  await app.close();
});

test("acceptance requires confirmation and a signer name", async () => {
  const { app } = buildApp(baseDevis());
  await app.ready();
  assert.equal((await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { accept: true } })).statusCode, 400);
  assert.equal((await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { signerName: "Jean Client", accept: false } })).statusCode, 400);
  await app.close();
});
