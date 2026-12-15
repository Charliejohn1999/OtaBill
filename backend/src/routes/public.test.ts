import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { makePublicRoutes } from "./public.js";
import { hashPublicToken } from "../domain/publicToken.js";

const TOKEN = "tok-abc";
const FROZEN_SHA = "a".repeat(64);

function baseDevis(over: Record<string, unknown> = {}) {
  return {
    id: "dev-1",
    number: "D-2026-0007",
    status: "SENT",
    version: 0,
    userId: "u1",
    // La date du devis fait foi pour sa validité (validity.ts).
    date: new Date().toISOString().slice(0, 10),
    issueDate: new Date(),
    payment: "À réception",
    validityMode: "ONE_MONTH",
    validityDate: null,
    createdAt: new Date(),
    firstViewedAt: null,
    subtitle: null,
    showSubtitle: false,
    publicTokenHash: hashPublicToken(TOKEN),
    acceptance: null as any,
    artifact: { sha256: FROZEN_SHA, pdf: Buffer.from("%PDF-frozen"), sizeBytes: 11 },
    client: { name: "Client A" },
    lines: [{ label: "Design", description: null, quantityMilli: 1000, unitPriceCts: 120000, unit: "hour", vatRatePpm: null }],
    ...over,
  };
}

function buildApp(devis: any, accesses: any[] = []) {
  const state = { devis, accesses, events: [] as any[], dedupe: new Set<string>(), acceptance: null as any, viewCount: 0 };
  const prisma = {
    devis: {
      findFirst: async ({ where }: any) =>
        (where.publicTokenHash === state.devis?.publicTokenHash
          || (where.id === state.devis?.id && where.userId === state.devis?.userId))
          ? { ...state.devis, acceptance: state.acceptance }
          : null,
      update: async ({ data }: any) => {
        if (data.status) state.devis.status = data.status;
        if (data.viewCount) { state.viewCount += 1; state.devis.firstViewedAt = state.devis.firstViewedAt ?? data.firstViewedAt; }
        return state.devis;
      },
      updateMany: async ({ where, data }: any) => {
        if (where.id !== state.devis.id || where.status !== state.devis.status || where.version !== state.devis.version) return { count: 0 };
        state.devis.status = data.status ?? state.devis.status;
        state.devis.version += data.version?.increment ?? 0;
        return { count: 1 };
      },
    },
    facture: { findFirst: async () => null, update: async () => ({}) },
    publicDocumentAccess: {
      findUnique: async ({ where }: any) => state.accesses.find((row: any) => row.tokenHash === where.tokenHash) ?? null,
      update: async ({ where, data }: any) => {
        const row = state.accesses.find((item: any) => item.id === where.id);
        if (row) Object.assign(row, data);
        return row;
      },
    },
    factureArtifact: { findFirst: async () => null },
    devisArtifact: {
      upsert: async ({ create }: any) => ({ sha256: create.sha256, pdf: create.pdf, sizeBytes: create.sizeBytes }),
    },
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
    $transaction: async (operation: any) => typeof operation === "function" ? operation(prisma) : Promise.all(operation),
  };
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma as any);
  app.register(makePublicRoutes(async () => ({ buffer: Buffer.from("%PDF-render"), filename: "D-2026-0007.pdf" })), { prefix: "/api/public" });
  return { app, state };
}

test("an unknown token returns 404", async () => {
  const { app } = buildApp(baseDevis());
  await app.ready();
  const res = await app.inject({ method: "GET", url: "/api/public/documents/nope" });
  assert.equal(res.statusCode, 404);
  await app.close();
});

test("the token is matched by hash, never stored in clear", async () => {
  const { app } = buildApp(baseDevis());
  await app.ready();
  // Le mock ne connaît que le hash : une requête avec le token clair matche.
  const res = await app.inject({ method: "GET", url: `/api/public/documents/${TOKEN}` });
  assert.equal(res.statusCode, 200);
  await app.close();
});

test("two versioned public links remain valid for the same document", async () => {
  const tokenA = "versioned-public-token-a";
  const tokenB = "versioned-public-token-b";
  const rows = [tokenA, tokenB].map((token, index) => ({
    id: `pa-${index}`,
    tokenHash: hashPublicToken(token),
    userId: "u1",
    docType: "devis",
    devisId: "dev-1",
    factureId: null,
    expiresAt: null,
    revokedAt: null,
    lastUsedAt: null,
    pdf: Buffer.from(`%PDF-version-${index}`),
    pdfSha256: `${index}`.repeat(64),
    pdfSizeBytes: 14,
  }));
  const { app } = buildApp(baseDevis({ publicTokenHash: null }), rows);
  await app.ready();
  assert.equal((await app.inject({ method: "GET", url: `/api/public/documents/${tokenA}` })).statusCode, 200);
  assert.equal((await app.inject({ method: "GET", url: `/api/public/documents/${tokenB}` })).statusCode, 200);
  const pdfA = await app.inject({ method: "GET", url: `/api/public/documents/${tokenA}/pdf` });
  const pdfB = await app.inject({ method: "GET", url: `/api/public/documents/${tokenB}/pdf` });
  assert.equal(pdfA.rawPayload.toString(), "%PDF-version-0");
  assert.equal(pdfB.rawPayload.toString(), "%PDF-version-1");
  // PDF-05 : le client enregistre un fichier au nom du document, pas le jeton du lien.
  assert.equal(pdfA.headers["content-disposition"], 'inline; filename="Devis D-2026-0007.pdf"');
  assert.ok(rows.every((row) => (row.lastUsedAt as unknown) instanceof Date));
  await app.close();
});

test("a revoked versioned link cannot fall back to a legacy token", async () => {
  const token = "revoked-versioned-token";
  const access = {
    id: "pa-revoked",
    tokenHash: hashPublicToken(token),
    userId: "u1",
    docType: "devis",
    devisId: "dev-1",
    factureId: null,
    expiresAt: null,
    revokedAt: new Date(),
  };
  const { app } = buildApp(baseDevis({ publicTokenHash: hashPublicToken(token) }), [access]);
  await app.ready();
  // Lien désactivé (devis rouvert) : réponse dédiée, jamais le document.
  const response = await app.inject({ method: "GET", url: `/api/public/documents/${token}` });
  assert.equal(response.statusCode, 410);
  assert.equal(response.json().code, "LINK_REVOKED");
  assert.equal(response.json().number, undefined);
  await app.close();
});

test("acceptance binds to the exact PDF version carried by the public link", async () => {
  const token = "accept-versioned-pdf-token";
  const versionHash = "c".repeat(64);
  const access = {
    id: "pa-versioned",
    tokenHash: hashPublicToken(token),
    userId: "u1",
    docType: "devis",
    devisId: "dev-1",
    factureId: null,
    expiresAt: null,
    revokedAt: null,
    pdf: Buffer.from("%PDF-version-accepted"),
    pdfSha256: versionHash,
    pdfSizeBytes: 21,
  };
  const { app, state } = buildApp(baseDevis({ publicTokenHash: null }), [access]);
  await app.ready();
  const response = await app.inject({
    method: "POST",
    url: `/api/public/documents/${token}/accept`,
    payload: { signerName: "Jean Version", accept: true },
  });
  assert.equal(response.statusCode, 200);
  assert.equal(state.acceptance.sha256, versionHash);
  assert.notEqual(state.acceptance.sha256, FROZEN_SHA);
  await app.close();
});

test("repeated views (many times) record only ONE VIEWED business event", async () => {
  const { app, state } = buildApp(baseDevis());
  await app.ready();
  for (let i = 0; i < 10; i += 1) {
    await app.inject({ method: "GET", url: `/api/public/documents/${TOKEN}` });
  }
  assert.equal(state.events.filter((e) => e.type === "VIEWED").length, 1);
  // Les consultations répétées sont comptées hors journal.
  assert.equal(state.viewCount, 10);
  await app.close();
});

test("accepting references the frozen artifact by hash (no byte duplication)", async () => {
  const { app, state } = buildApp(baseDevis());
  await app.ready();
  const res = await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { signerName: "Jean Client", accept: true } });
  assert.equal(res.statusCode, 200);
  assert.equal(state.devis.status, "ACCEPTED");
  // L'acceptation porte le hash de l'artefact figé, et ne stocke pas de bytes.
  assert.equal(state.acceptance.sha256, FROZEN_SHA);
  assert.equal(state.acceptance.pdf, undefined);
  assert.equal(state.events.filter((e) => e.type === "ACCEPTED").length, 1);
  await app.close();
});

test("a second acceptance is idempotent", async () => {
  const { app, state } = buildApp(baseDevis());
  await app.ready();
  await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { signerName: "Jean Client", accept: true } });
  const res2 = await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { signerName: "Autre", accept: true } });
  assert.equal(JSON.parse(res2.body).alreadyAccepted, true);
  assert.equal(state.acceptance.signerName, "Jean Client");
  assert.equal(state.events.filter((e) => e.type === "ACCEPTED").length, 1);
  await app.close();
});

test("an expired devis cannot be accepted", async () => {
  const old = new Date();
  old.setMonth(old.getMonth() - 3);
  const { app } = buildApp(baseDevis({ date: old.toISOString().slice(0, 10), issueDate: old }));
  await app.ready();
  const res = await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { signerName: "Jean Client", accept: true } });
  assert.equal(res.statusCode, 410);
  await app.close();
});

test("acceptance requires confirmation and a signer name", async () => {
  const { app } = buildApp(baseDevis());
  await app.ready();
  assert.equal((await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { accept: true } })).statusCode, 400);
  assert.equal((await app.inject({ method: "POST", url: `/api/public/documents/${TOKEN}/accept`, payload: { signerName: "Jean Client", accept: false } })).statusCode, 400);
  await app.close();
});
