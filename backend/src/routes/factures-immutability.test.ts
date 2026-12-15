import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { makeFactureRoutes } from "./factures.js";

type MockFn<T = unknown> = ((...args: any[]) => Promise<T>) & { calls: any[][] };

function mockFn<T = unknown>(implementation: (...args: any[]) => Promise<T> | T): MockFn<T> {
  const fn = (async (...args: any[]) => {
    fn.calls.push(args);
    return implementation(...args);
  }) as MockFn<T>;
  fn.calls = [];
  return fn;
}

async function withApp(app: FastifyInstance, run: () => Promise<void>) {
  try {
    await app.ready();
    await run();
  } finally {
    await app.close();
  }
}

const FAKE_PDF = Buffer.from("%PDF-fake");

// Compteur de numéros en mémoire : répond aux trois requêtes brutes de
// utils/documentNumbers.ts (plus grand numéro existant, lecture du compteur,
// réservation). Le numéro n'est attribué qu'à l'émission.
function fakeCounter() {
  let lastValue = 0;
  return async (query: any) => {
    const sql = query?.strings?.join(" ") ?? "";
    if (sql.includes("MAX(SUBSTRING")) return [{ lastValue: 0 }];
    if (sql.includes("INSERT INTO \"DocumentCounter\"")) return [{ lastValue: ++lastValue }];
    if (sql.includes("FROM \"DocumentCounter\"")) return lastValue ? [{ lastValue }] : [];
    return [];
  };
}
const COMMAND_HEADERS = { "idempotency-key": "financial-command-test-0001" };

async function buildApp(prisma: any) {
  prisma.documentEvent ??= { create: mockFn(async ({ data }: any) => data) };
  prisma.$transaction ??= async (operation: any) => typeof operation === "function" ? operation(prisma) : Promise.all(operation);
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma);
  app.addHook("onRequest", async (request) => {
    (request as any).user = { userId: "user-a" };
  });
  // Rendu PDF injecté : aucun appel au pdf-service dans les tests.
  await app.register(makeFactureRoutes(async () => FAKE_PDF), { prefix: "/api/factures" });
  return app;
}

const baseLines = [
  { id: "l1", label: "Design", description: null, quantityMilli: 1000, unitPriceCts: 20000, vatRateCode: null, vatRatePpm: null },
  { id: "l2", label: "Dev", description: null, quantityMilli: 1000, unitPriceCts: 15000, vatRateCode: null, vatRatePpm: null },
];

function issuedFacture(overrides: Record<string, unknown> = {}) {
  return {
    id: "fact-1",
    number: "F-2026-0001",
    kind: "INVOICE",
    status: "SENT",
    version: 0,
    amountCts: 35000,
    currency: "CHF",
    issuedAt: new Date("2026-07-01T10:00:00Z"),
    snapshot: { version: 1 },
    relatedFactureId: null,
    clientId: "client-a",
    userId: "user-a",
    devisId: null,
    date: "01.07.2026",
    payment: "À réception",
    legal: "Mentions",
    subtitle: null,
    showSubtitle: false,
    pdfSettings: null,
    client: { id: "client-a", name: "Client A", addressLine1: "Grand-Rue 10", postalCode: "1201", city: "Genève", country: "CH" },
    devis: null,
    lines: baseLines,
    ...overrides,
  };
}

test("PUT rejects any content change on an issued invoice", async () => {
  const update = mockFn(async () => ({}));
  const app = await buildApp({
    facture: { findFirst: mockFn(async () => issuedFacture()), update },
    factureLine: { deleteMany: mockFn(async () => ({})) },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PUT",
      url: "/api/factures/fact-1",
      payload: { status: "envoyée", amount: 1, clientId: "client-a", lines: [{ label: "X", quantity: 1, unitPrice: 100 }] },
    });

    assert.equal(response.statusCode, 409);
    assert.match(JSON.parse(response.body).error, /émise/);
    assert.equal(update.calls.length, 0);
  });
});

test("DELETE rejects an issued invoice", async () => {
  const del = mockFn(async () => ({}));
  const app = await buildApp({
    facture: { findFirst: mockFn(async () => issuedFacture()), delete: del },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "DELETE", url: "/api/factures/fact-1" });

    assert.equal(response.statusCode, 409);
    assert.match(JSON.parse(response.body).error, /avoir/);
    assert.equal(del.calls.length, 0);
  });
});

test("bulk delete skips issued invoices and reports them", async () => {
  const deleteMany = mockFn(async () => ({ count: 1 }));
  const app = await buildApp({
    facture: {
      findMany: mockFn(async () => [
        { id: "fact-1", number: "F-2026-0001", issuedAt: new Date() },
        { id: "fact-2", number: "F-2026-0002", issuedAt: null },
      ]),
      deleteMany,
    },
    factureLine: { deleteMany: mockFn(async () => ({})) },
    $transaction: async (fn: any) => fn({
      factureLine: { deleteMany: mockFn(async () => ({})) },
      facture: { deleteMany },
    }),
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/factures/bulk/delete",
      payload: { ids: ["fact-1", "fact-2"] },
    });

    const body = JSON.parse(response.body);
    assert.equal(body.deleted, 1);
    assert.deepEqual(body.skipped, ["F-2026-0001"]);
    assert.deepEqual(deleteMany.calls[0][0].where.id.in, ["fact-2"]);
  });
});

test("the explicit issue command freezes one PDF with a versioned snapshot", async () => {
  const draft = issuedFacture({ number: null, issuedAt: null, snapshot: null, status: "DRAFT" });
  let state: any = { ...draft, issuanceToken: null, issuanceStartedAt: null };
  const artifactCreate = mockFn(async (args: any) => args.data);
  const factureUpdate = mockFn(async (args: any) => {
    state = { ...state, ...args.data };
    return state;
  });
  const factureFindFirst = mockFn(async (args: any) => {
    if (args?.where?.issuanceToken && args.where.issuanceToken !== state.issuanceToken) return null;
    if (args?.select) return { id: state.id };
    return state;
  });
  const factureUpdateMany = mockFn(async (args: any) => {
    state = { ...state, ...args.data };
    return { count: 1 };
  });
  const prisma: any = {
    facture: {
      findFirst: factureFindFirst,
      updateMany: factureUpdateMany,
      update: factureUpdate,
    },
    factureArtifact: { create: artifactCreate },
    user: { findUnique: mockFn(async () => ({ id: "user-a", name: "Alex", company: "Studio", address: "Rue 1", postalCode: "1000", city: "Lausanne", countryCode: "CH", vatRegime: "FRANCHISE", iban: "CH9300762011623852957", defaultCurrency: "CHF" })) },
    documentSettings: { findUnique: mockFn(async () => ({ vatMention: "TVA non applicable", showVatMention: true, footerText: null })) },
    documentEvent: { create: mockFn(async () => ({})) },
    $queryRaw: fakeCounter(),
  };
  prisma.$transaction = async (fn: any) => fn(prisma);
  const app = await buildApp(prisma);

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/factures/fact-1/issue",
    });

    assert.equal(response.statusCode, 200);
    assert.equal(JSON.parse(response.body).status, "émise");
    // Artifact : le PDF rendu est stocké avec son hash SHA-256.
    assert.equal(artifactCreate.calls.length, 1);
    const artifact = artifactCreate.calls[0][0].data;
    assert.equal(artifact.sha256, createHash("sha256").update(FAKE_PDF).digest("hex"));
    assert.equal(artifact.sizeBytes, FAKE_PDF.length);
    // L'émission pose issuedAt + snapshot versionné.
    const issuanceUpdate = factureUpdate.calls.find((c) => c[0].data.issuedAt);
    assert.ok(issuanceUpdate, "issuance update ran");
    // Le numéro est attribué par cette même écriture, et c'est celui du PDF figé.
    assert.match(issuanceUpdate![0].data.number, /^F-\d{4}-0001$/);
    assert.equal(issuanceUpdate![0].data.snapshot.number, issuanceUpdate![0].data.number);
    assert.equal(JSON.parse(response.body).number, issuanceUpdate![0].data.number);
    assert.equal(issuanceUpdate![0].data.snapshot.version, 2);
    assert.equal(issuanceUpdate![0].data.snapshot.emitter.countryCode, "CH");
    assert.equal(prisma.documentEvent.create.calls.filter((call: any[]) => call[0].data.type === "ISSUED").length, 1);
  });
});

test("changing a draft status cannot implicitly issue it", async () => {
  const artifactCreate = mockFn(async () => ({}));
  const update = mockFn(async () => ({}));
  const app = await buildApp({
    facture: { findFirst: mockFn(async () => issuedFacture({ issuedAt: null, status: "DRAFT" })), update },
    factureArtifact: { create: artifactCreate },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/api/factures/fact-1/status",
      payload: { status: "envoyée" },
    });
    assert.equal(response.statusCode, 409);
    assert.match(JSON.parse(response.body).error, /interdite/);
    assert.equal(update.calls.length, 0);
    assert.equal(artifactCreate.calls.length, 0);
  });
});

test("an issued invoice can never go back to draft", async () => {
  const update = mockFn(async () => ({}));
  const app = await buildApp({
    facture: { findFirst: mockFn(async () => issuedFacture()), update },
  });

  await withApp(app, async () => {
    const response = await app.inject({
      method: "PATCH",
      url: "/api/factures/fact-1/status",
      payload: { status: "brouillon" },
    });

    assert.equal(response.statusCode, 409);
    assert.equal(update.calls.length, 0);
  });
});

test("the explicit full-payment command is atomic and does not re-render", async () => {
  const artifactCreate = mockFn(async () => ({}));
  let state: any = issuedFacture({ version: 0 });
  const prisma: any = {
    facture: {
      findFirst: mockFn(async ({ where }: any) => {
        if (where.paymentIdempotencyKey) return state.paymentIdempotencyKey === where.paymentIdempotencyKey ? state : null;
        return where.id === state.id ? state : null;
      }),
      updateMany: mockFn(async ({ where, data }: any) => {
        if (where.id !== state.id || where.version !== state.version || where.status !== state.status) return { count: 0 };
        state = { ...state, ...data, version: state.version + (data.version?.increment ?? 0) };
        return { count: 1 };
      }),
    },
    factureArtifact: { create: artifactCreate },
  };
  const app = await buildApp(prisma);

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/factures/fact-1/pay",
      headers: COMMAND_HEADERS,
      payload: { paidAt: "2026-07-08", paymentMethod: "Virement", expectedVersion: 0 },
    });

    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body);
    assert.equal(body.facture.status, "payée");
    assert.equal(body.facture.paymentIdempotencyKey, undefined);
    assert.equal(body.facture.paymentPayloadHash, undefined);
    // Déjà émise : aucun nouveau rendu, aucun nouvel artifact.
    assert.equal(artifactCreate.calls.length, 0);
    const replay = await app.inject({
      method: "POST", url: "/api/factures/fact-1/pay", headers: COMMAND_HEADERS,
      payload: { paidAt: "2026-07-08", paymentMethod: "Virement", expectedVersion: 0 },
    });
    assert.equal(replay.statusCode, 200);
    assert.equal(JSON.parse(replay.body).replayed, true);
    assert.equal(prisma.documentEvent.create.calls.filter((call: any[]) => call[0].data.type === "PAID").length, 1);
  });
});

test("GET pdf serves the frozen artifact instead of re-rendering", async () => {
  const artifact = { pdf: new Uint8Array(FAKE_PDF), sha256: "abc123", sizeBytes: FAKE_PDF.length, facture: { number: "F-2026-0042", kind: "INVOICE" } };
  const app = await buildApp({
    factureArtifact: { findFirst: mockFn(async () => artifact) },
    facture: { findFirst: mockFn(async () => issuedFacture()) },
  });

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/factures/fact-1/pdf" });

    assert.equal(response.statusCode, 200);
    assert.equal(response.headers["content-type"], "application/pdf");
    // PDF-05 : le fichier porte le numéro de la facture, pas son identifiant technique.
    assert.equal(response.headers["content-disposition"], 'inline; filename="Facture F-2026-0042.pdf"');
    assert.equal(response.headers["x-document-sha256"], "abc123");
    assert.equal(response.rawPayload.toString(), FAKE_PDF.toString());
  });
});

function avoirPrisma(original: any) {
  let currentOriginal = { version: 0, ...original };
  let createdAvoir: any = null;
  let issuanceToken: string | null = null;
  const factureUpdate = mockFn(async (args: any) => {
    if (createdAvoir && args.where.id === createdAvoir.id) {
      createdAvoir = { ...createdAvoir, ...args.data };
      return createdAvoir;
    }
    currentOriginal = { ...currentOriginal, ...args.data };
    return currentOriginal;
  });
  const prisma: any = {
    facture: {
      findFirst: mockFn(async (args: any) => {
        if (args?.where?.creditRequestKey) {
          return createdAvoir?.creditRequestKey === args.where.creditRequestKey ? createdAvoir : null;
        }
        if (args?.where?.id === currentOriginal.id) return currentOriginal;
        if (createdAvoir && args?.where?.id === createdAvoir.id) {
          if (args.where.issuanceToken && args.where.issuanceToken !== issuanceToken) return null;
          if (args.select) return { id: createdAvoir.id };
          return { ...createdAvoir, issuanceToken };
        }
        return null;
      }),
      create: mockFn(async (args: any) => {
        createdAvoir = {
          id: "avoir-1",
          ...args.data,
          version: 0,
          issuedAt: null,
          snapshot: null,
          lines: args.data.lines.create.map((l: any, i: number) => ({ id: `al${i}`, ...l })),
          client: original.client,
          devis: null,
        };
        return createdAvoir;
      }),
      updateMany: mockFn(async (args: any) => {
        if (createdAvoir && args.where.id === createdAvoir.id) {
          issuanceToken = args.data.issuanceToken ?? issuanceToken;
          createdAvoir = {
            ...createdAvoir,
            ...args.data,
            version: createdAvoir.version + (args.data.version?.increment ?? 0),
          };
          return { count: 1 };
        }
        if (args.where.id === currentOriginal.id) {
          currentOriginal = {
            ...currentOriginal,
            ...args.data,
            version: currentOriginal.version + (args.data.version?.increment ?? 0),
          };
          return { count: 1 };
        }
        return { count: 0 };
      }),
      update: factureUpdate,
      aggregate: mockFn(async (args: any) => ({
        _sum: {
          amountCts: createdAvoir
            && (!args.where.issuedAt || createdAvoir.issuedAt)
            ? createdAvoir.amountCts
            : null,
        },
      })),
    },
    factureArtifact: { create: mockFn(async (args: any) => args.data) },
    user: { findUnique: mockFn(async () => ({ id: "user-a", name: "Alex", company: "Studio", address: "Rue 1", postalCode: "1000", city: "Lausanne", countryCode: "CH", vatRegime: "FRANCHISE" })) },
    // Franchise : la résolution des taux d'un avoir partiel retombe sur ZERO.
    vatRateSchedule: { findMany: mockFn(async () => []) },
    documentSettings: { findUnique: mockFn(async () => null) },
  };
  const counter = fakeCounter();
  prisma.$queryRaw = async (query: any) => {
    const sql = query?.strings?.join(" ") ?? "";
    if (sql.includes("FOR UPDATE")) return [{ id: currentOriginal.id }];
    return counter(query);
  };
  prisma.$transaction = async (operation: any) => {
    if (Array.isArray(operation)) return Promise.all(operation);
    return operation(prisma);
  };
  return { prisma, factureUpdate };
}

test("a full credit note negates every line, gets an A- number and cancels the original", async () => {
  const original = issuedFacture();
  const { prisma, factureUpdate } = avoirPrisma(original);
  const app = await buildApp(prisma);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/factures/fact-1/avoir", headers: COMMAND_HEADERS, payload: {} });

    assert.equal(response.statusCode, 201);
    const body = JSON.parse(response.body);
    assert.match(body.avoir.number, /^A-\d{4}-0001$/);
    assert.equal(body.avoir.kind, "CREDIT_NOTE");
    assert.equal(body.avoir.amount, -350);
    assert.ok(body.avoir.lines.every((l: any) => l.unitPrice < 0));
    assert.equal(body.avoir.relatedFactureId, "fact-1");
    // Avoir total → l'original passe annulée.
    assert.equal(body.originalStatus, "annulée");
    // L'avoir est émis immédiatement (artifact + issuedAt).
    assert.equal(prisma.factureArtifact.create.calls.length, 1);
    const replay = await app.inject({ method: "POST", url: "/api/factures/fact-1/avoir", headers: COMMAND_HEADERS, payload: {} });
    assert.equal(replay.statusCode, 201);
    assert.equal(JSON.parse(replay.body).avoir.id, body.avoir.id);
    assert.equal(prisma.facture.create.calls.length, 1);
  });
});

test("a partial credit note leaves the original status untouched", async () => {
  const original = issuedFacture();
  const { prisma, factureUpdate } = avoirPrisma(original);
  const app = await buildApp(prisma);

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/factures/fact-1/avoir",
      headers: COMMAND_HEADERS,
      payload: { lines: [{ label: "Geste commercial", quantity: 1, unitPrice: 100 }], reason: "Retard de livraison" },
    });

    assert.equal(response.statusCode, 201);
    const body = JSON.parse(response.body);
    assert.equal(body.avoir.amount, -100);
    assert.equal(body.originalStatus, null);
    assert.match(body.avoir.legal, /Motif de l'avoir : Retard de livraison/);
  });
});

test("credit notes are rejected on drafts, on credit notes, and beyond the original amount", async () => {
  const cases = [
    { facture: issuedFacture({ issuedAt: null }), payload: {}, match: /brouillon/ },
    { facture: issuedFacture({ kind: "CREDIT_NOTE" }), payload: {}, match: /avoir ne peut pas/ },
    { facture: issuedFacture(), payload: { lines: [{ label: "Trop", quantity: 1, unitPrice: 9999 }] }, match: /dépasser/ },
  ];

  for (const c of cases) {
    const { prisma } = avoirPrisma(c.facture);
    const app = await buildApp(prisma);
    await withApp(app, async () => {
      const response = await app.inject({ method: "POST", url: "/api/factures/fact-1/avoir", headers: COMMAND_HEADERS, payload: c.payload });
      assert.equal(response.statusCode, 400);
      assert.match(JSON.parse(response.body).error, c.match);
      assert.equal(prisma.facture.create.calls.length, 0);
    });
  }
});
