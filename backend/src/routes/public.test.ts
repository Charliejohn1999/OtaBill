import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { makePublicRoutes } from "./public.js";

const FAKE_PDF = Buffer.from("%PDF-public");

function baseDevis(over: Record<string, unknown> = {}) {
  return {
    id: "dev-1",
    number: "D-2026-0007",
    status: "SENT",
    userId: "u1",
    date: "10 juil. 2026",
    payment: "À réception",
    validityMode: "ONE_MONTH",
    validityDate: null,
    createdAt: new Date(),
    subtitle: null,
    showSubtitle: false,
    publicToken: "tok-abc",
    acceptance: null as any,
    client: { name: "Client A" },
    lines: [{ label: "Design", description: null, quantityMilli: 1000, unitPriceCts: 120000, unit: "hour", vatRatePpm: null }],
    ...over,
  };
}

function buildApp(devis: any) {
  const state = {
    devis,
    events: [] as any[],
    dedupe: new Set<string>(),
    acceptance: null as any,
  };
  const prisma = {
    devis: {
      findFirst: async ({ where }: any) => (where.publicToken === state.devis?.publicToken ? { ...state.devis, acceptance: state.acceptance } : null),
      update: async ({ data }: any) => { state.devis.status = data.status; return state.devis; },
    },
    facture: { findFirst: async () => null },
    factureArtifact: { findFirst: async () => null },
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
  app.register(makePublicRoutes(async () => ({ buffer: FAKE_PDF, filename: "D-2026-0007.pdf" })), { prefix: "/api/public" });
  return { app, state };
}

test("an unknown token returns 404", async () => {
  const { app } = buildApp(baseDevis());
  await app.ready();
  const res = await app.inject({ method: "GET", url: "/api/public/documents/does-not-exist" });
  assert.equal(res.statusCode, 404);
  await app.close();
});

test("viewing the document returns a public payload and records VIEWED once per day", async () => {
  const { app, state } = buildApp(baseDevis());
  await app.ready();
  const res = await app.inject({ method: "GET", url: "/api/public/documents/tok-abc" });
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.number, "D-2026-0007");
  assert.equal(body.emitter.company, "Studio");
  assert.equal(body.totals.net, 1200);
  assert.equal(body.acceptable, true);
  // Un refresh le même jour ne recrée pas d'événement VIEWED.
  await app.inject({ method: "GET", url: "/api/public/documents/tok-abc" });
  assert.equal(state.events.filter((e) => e.type === "VIEWED").length, 1);
  await app.close();
});

test("accepting a devis freezes it, sets ACCEPTED status and records the event", async () => {
  const { app, state } = buildApp(baseDevis());
  await app.ready();
  const res = await app.inject({ method: "POST", url: "/api/public/documents/tok-abc/accept", payload: { signerName: "Jean Client", accept: true } });
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.accepted, true);
  assert.equal(body.signerName, "Jean Client");
  assert.equal(state.devis.status, "ACCEPTED");
  assert.equal(state.acceptance.sha256.length, 64);
  assert.equal(Buffer.from(state.acceptance.pdf).toString(), FAKE_PDF.toString());
  assert.equal(state.events.filter((e) => e.type === "ACCEPTED").length, 1);
  await app.close();
});

test("a second acceptance is idempotent (no duplicate acceptance or event)", async () => {
  const { app, state } = buildApp(baseDevis());
  await app.ready();
  await app.inject({ method: "POST", url: "/api/public/documents/tok-abc/accept", payload: { signerName: "Jean Client", accept: true } });
  const res2 = await app.inject({ method: "POST", url: "/api/public/documents/tok-abc/accept", payload: { signerName: "Someone Else", accept: true } });
  assert.equal(res2.statusCode, 200);
  assert.equal(JSON.parse(res2.body).alreadyAccepted, true);
  // Le signataire d'origine est conservé, pas écrasé.
  assert.equal(state.acceptance.signerName, "Jean Client");
  assert.equal(state.events.filter((e) => e.type === "ACCEPTED").length, 1);
  await app.close();
});

test("an expired devis cannot be accepted", async () => {
  const old = new Date();
  old.setMonth(old.getMonth() - 3);
  const { app } = buildApp(baseDevis({ createdAt: old, validityMode: "ONE_MONTH" }));
  await app.ready();
  const res = await app.inject({ method: "POST", url: "/api/public/documents/tok-abc/accept", payload: { signerName: "Jean Client", accept: true } });
  assert.equal(res.statusCode, 410);
  await app.close();
});

test("acceptance requires an explicit confirmation and a signer name", async () => {
  const { app } = buildApp(baseDevis());
  await app.ready();
  const noName = await app.inject({ method: "POST", url: "/api/public/documents/tok-abc/accept", payload: { accept: true } });
  assert.equal(noName.statusCode, 400);
  const noConfirm = await app.inject({ method: "POST", url: "/api/public/documents/tok-abc/accept", payload: { signerName: "Jean Client", accept: false } });
  assert.equal(noConfirm.statusCode, 400);
  await app.close();
});
