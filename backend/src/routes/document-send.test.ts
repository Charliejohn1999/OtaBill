import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { makeDevisRoutes } from "./devis.js";
import { makeFactureRoutes } from "./factures.js";
import type { Mail, Mailer, MailResult } from "../services/mailer.js";
import { MAIL_FAILURE_MESSAGES, MailerError } from "../services/mailer.js";
import { config } from "../config.js";
import { usageCounterFake } from "../testing/usageCounterFake.js";

const COMMERCIAL_ADDR = config.commercialEmailAddress;

// Semaine 8 : envoi d'un devis/facture par email. Le provider email et le
// rendu PDF sont injectés — les tests ne touchent ni le pdf-service ni Resend.

type MockFn<T = unknown> = ((...args: any[]) => Promise<T>) & { calls: any[][] };

function mockFn<T = unknown>(implementation: (...args: any[]) => Promise<T> | T): MockFn<T> {
  const fn = (async (...args: any[]) => {
    fn.calls.push(args);
    return implementation(...args);
  }) as MockFn<T>;
  fn.calls = [];
  return fn;
}

function fakeMailer(impl: (mail: Mail) => Promise<MailResult> | MailResult): Mailer & { sent: Mail[] } {
  const sent: Mail[] = [];
  return {
    sent,
    async send(mail: Mail) {
      sent.push(mail);
      return impl(mail);
    },
  };
}

async function withApp(app: FastifyInstance, run: () => Promise<void>) {
  try {
    await app.ready();
    await run();
  } finally {
    await app.close();
  }
}

const FAKE_PDF = Buffer.from("%PDF-fake-content");
const SEND_HEADERS = { "idempotency-key": "intent-document-send-0001" };

function emailRecordMock() {
  return mockFn(async (args: any) => ({ id: "email-1", createdAt: new Date("2026-07-09T12:00:00Z"), ...args.data }));
}

function withOutboxDefaults(prisma: any) {
  const records = new Map<string, any>();
  const accesses = new Map<string, any>();
  const originalEmail = prisma.emailMessage ?? {};
  const originalAccess = prisma.publicDocumentAccess ?? {};
  let emailSeq = 0;
  let accessSeq = 0;

  const emailMessage = {
    ...originalEmail,
    create: async (args: any) => {
      const composite = `${args.data.userId}:${args.data.idempotencyKey}`;
      if ([...records.values()].some((row) => `${row.userId}:${row.idempotencyKey}` === composite)) {
        const error: any = new Error("duplicate email intent");
        error.code = "P2002";
        throw error;
      }
      const created = originalEmail.create
        ? await originalEmail.create(args)
        : { id: `email-${++emailSeq}`, createdAt: new Date("2026-07-09T12:00:00Z"), ...args.data };
      const row = { attempts: 0, providerId: null, error: null, updatedAt: created.createdAt, ...created };
      records.set(row.id, row);
      return { ...row };
    },
    findUnique: async ({ where }: any) => {
      let row: any = null;
      if (where.id) row = records.get(where.id) ?? null;
      if (where.userId_idempotencyKey) {
        row = [...records.values()].find((item) =>
          item.userId === where.userId_idempotencyKey.userId
          && item.idempotencyKey === where.userId_idempotencyKey.idempotencyKey) ?? null;
      }
      if (row) return { ...row };
      return originalEmail.findUnique ? originalEmail.findUnique({ where }) : null;
    },
    updateMany: async ({ where, data }: any) => {
      const row = records.get(where.id);
      if (!row || (where.status?.in && !where.status.in.includes(row.status))) return { count: 0 };
      Object.assign(row, data, {
        attempts: data.attempts?.increment ? row.attempts + data.attempts.increment : (data.attempts ?? row.attempts),
        updatedAt: new Date(),
      });
      records.set(row.id, row);
      return { count: 1 };
    },
    update: async ({ where, data }: any) => {
      const row = records.get(where.id);
      if (!row) throw new Error(`unknown email ${where.id}`);
      Object.assign(row, data, { updatedAt: new Date() });
      records.set(row.id, row);
      return { ...row };
    },
  };

  const publicDocumentAccess = {
    ...originalAccess,
    upsert: async ({ where, create }: any) => {
      if (accesses.has(where.tokenHash)) return { ...accesses.get(where.tokenHash) };
      const row = originalAccess.upsert
        ? await originalAccess.upsert({ where, create, update: {} })
        : { id: `access-${++accessSeq}`, ...create };
      accesses.set(where.tokenHash, row);
      return { ...row };
    },
  };

  const wrapped: any = { usageCounter: usageCounterFake(), ...prisma, emailMessage, publicDocumentAccess };
  wrapped.$transaction = async (input: any) => {
    if (typeof input === "function") return input(wrapped);
    if (prisma.$transaction) return prisma.$transaction(input);
    return Promise.all(input);
  };
  return wrapped;
}

const EMITTER = { id: "user-a", name: "Alex", company: "Studio", email: "alex@studio.test", defaultCurrency: "CHF" };

// --- Devis ---

async function buildDevisApp(prisma: any, mailer: Mailer, renderPdf: (...args: any[]) => Promise<Buffer> = async () => FAKE_PDF) {
  // Défauts pour le flux de partage public (token/artefact) ; surchargeables.
  let statusOverride: string | null = null;
  let versionOverride: number | null = null;
  const originalDevis = prisma.devis ?? {};
  const withDefaults = withOutboxDefaults({
    devisArtifact: { upsert: async () => ({}) },
    devisAcceptance: { findUnique: async () => null },
    ...prisma,
    devis: {
      ...originalDevis,
      findFirst: async (args: any) => {
        const row = await originalDevis.findFirst(args);
        return row && statusOverride ? { ...row, status: statusOverride, version: versionOverride ?? row.version } : row;
      },
      updateMany: async ({ where, data }: any) => {
        const row = await originalDevis.findFirst({ where });
        if (!row || (where.status && row.status !== where.status)) return { count: 0 };
        statusOverride = data.status ?? row.status;
        versionOverride = (row.version ?? 0) + (data.version?.increment ?? 0);
        return { count: 1 };
      },
    },
  });
  const app = Fastify({ logger: false });
  app.decorate("prisma", withDefaults);
  app.addHook("onRequest", async (request) => {
    (request as any).user = { userId: "user-a" };
  });
  await app.register(makeDevisRoutes(mailer, renderPdf), { prefix: "/api/devis" });
  return app;
}

function draftDevis(overrides: Record<string, unknown> = {}) {
  return {
    id: "dev-1",
    number: "D-2026-0001",
    status: "DRAFT",
    version: 0,
    amountCts: 35000,
    date: "01.07.2026",
    payment: "À réception",
    legal: null,
    subtitle: null,
    showSubtitle: false,
    clientId: "client-a",
    userId: "user-a",
    pdfSettings: null,
    publicToken: "tok-dev-1",
    client: { id: "client-a", name: "Client A", contact: "Jean", email: "jean@client.test" },
    lines: [{ id: "l1", label: "Design", description: null, quantityMilli: 1000, unitPriceCts: 35000, vatRateCode: null, vatRatePpm: null }],
    ...overrides,
  };
}

test("sending a draft devis emails the client with the PDF, records it and moves to SENT", async () => {
  const mailer = fakeMailer(() => ({ id: "provider-123" }));
  const emailCreate = emailRecordMock();
  const artifactUpsert = mockFn(async () => ({}));
  const devisUpdate = mockFn(async (args: any) => draftDevis({ status: args.data.status }));
  const prisma = {
    devis: { findFirst: mockFn(async () => draftDevis()), update: devisUpdate },
    user: { findUnique: mockFn(async () => EMITTER) },
    devisArtifact: { upsert: artifactUpsert },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
  };
  const app = await buildDevisApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", headers: SEND_HEADERS, payload: {} });

    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body);
    assert.equal(body.email.status, "sent");
    assert.equal(body.email.providerId, "provider-123");
    assert.equal(body.email.toEmail, "jean@client.test");
    assert.equal(body.devis.status, "envoyé");

    // L'email part avec le PDF en pièce jointe nommée d'après le document.
    assert.equal(mailer.sent.length, 1);
    assert.equal(mailer.sent[0].to, "jean@client.test");
    // Identité commerciale : From = nom entreprise <documents@domaine>,
    // Reply-To = email du compte (aucune adresse de réponse personnalisée).
    assert.equal(mailer.sent[0].from, `Studio <${COMMERCIAL_ADDR}>`);
    assert.equal(mailer.sent[0].replyTo, "alex@studio.test");
    assert.equal(mailer.sent[0].attachments?.[0].filename, "Devis D-2026-0001.pdf");
    assert.equal(mailer.sent[0].attachments?.[0].content.toString(), FAKE_PDF.toString());

    // L'intention est d'abord persistée dans l'outbox avant tout appel réseau.
    assert.equal(emailCreate.calls[0][0].data.status, "queued");
    assert.equal(body.devis.status, "envoyé");
    // Traçabilité : le From/Reply-To exact envoyé est persisté sur le record.
    assert.equal(emailCreate.calls[0][0].data.fromHeader, `Studio <${COMMERCIAL_ADDR}>`);
    assert.equal(emailCreate.calls[0][0].data.replyTo, "alex@studio.test");
    assert.equal(artifactUpsert.calls.length, 1);
  });
});

test("a custom recipient, subject, message and cc-self are honored", async () => {
  const mailer = fakeMailer(() => ({ id: "p1" }));
  const emailCreate = emailRecordMock();
  const prisma = {
    devis: { findFirst: mockFn(async () => draftDevis()), update: mockFn(async () => draftDevis({ status: "SENT" })) },
    user: { findUnique: mockFn(async () => EMITTER) },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
  };
  const app = await buildDevisApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/devis/dev-1/send",
      headers: SEND_HEADERS,
      payload: { to: "autre@client.test", subject: "Votre devis", message: "Bonjour,\n\nCi-joint.", ccSelf: true, confirmRecipient: true },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(mailer.sent[0].to, "autre@client.test");
    assert.equal(mailer.sent[0].subject, "Votre devis");
    assert.deepEqual(mailer.sent[0].cc, ["alex@studio.test"]);
    assert.equal(emailCreate.calls[0][0].data.toEmail, "autre@client.test");
    assert.equal(emailCreate.calls[0][0].data.cc, "alex@studio.test");
  });
});

// Audit de décembre 2026, SEC-03.
test("SEC-03 another address than the client's is refused until the user confirms it, and nothing is rendered or sent", async () => {
  const mailer = fakeMailer(() => ({ id: "p1" }));
  const emailCreate = emailRecordMock();
  const renderPdf = mockFn(async () => FAKE_PDF);
  const prisma = {
    devis: { findFirst: mockFn(async () => draftDevis()), update: mockFn(async () => draftDevis({ status: "SENT" })) },
    user: { findUnique: mockFn(async () => EMITTER) },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
  };
  const app = await buildDevisApp(prisma, mailer, renderPdf);

  await withApp(app, async () => {
    const refused = await app.inject({
      method: "POST", url: "/api/devis/dev-1/send", headers: SEND_HEADERS,
      payload: { to: "inconnu@ailleurs.test" },
    });
    assert.equal(refused.statusCode, 409);
    assert.equal(refused.json().code, "RECIPIENT_NOT_CONFIRMED");
    assert.match(refused.json().error, /inconnu@ailleurs\.test n'est pas celle de la fiche du client/);
    assert.equal(mailer.sent.length, 0);
    assert.equal(emailCreate.calls.length, 0);
    assert.equal(renderPdf.calls.length, 0, "no PDF is rendered for a refused send");

    // La même adresse que la fiche, à la casse près, ne demande rien.
    const same = await app.inject({
      method: "POST", url: "/api/devis/dev-1/send", headers: SEND_HEADERS,
      payload: { to: draftDevis().client.email.toUpperCase() },
    });
    assert.equal(same.statusCode, 200);
    assert.equal(mailer.sent.length, 1);
  });
});

test("SEC-03 the daily e-mail limit of the account refuses the next send with a sentence that says when it resumes", async () => {
  const mailer = fakeMailer(() => ({ id: "p1" }));
  const emailCreate = emailRecordMock();
  const usageCounter = usageCounterFake();
  const prisma = {
    usageCounter,
    devis: { findFirst: mockFn(async () => draftDevis()), update: mockFn(async () => draftDevis({ status: "SENT" })) },
    user: { findUnique: mockFn(async () => EMITTER) },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
  };
  const app = await buildDevisApp(prisma, mailer);
  const original = config.emailDailyLimit;
  config.emailDailyLimit = 2;
  try {
    await withApp(app, async () => {
      for (const key of ["intent-quota-0000000001", "intent-quota-0000000002"]) {
        const sent = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", headers: { "idempotency-key": key }, payload: {} });
        assert.equal(sent.statusCode, 200);
      }
      const refused = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", headers: { "idempotency-key": "intent-quota-0000000003" }, payload: {} });
      assert.equal(refused.statusCode, 429);
      assert.equal(refused.json().code, "EMAIL_DAILY_LIMIT");
      assert.match(refused.json().error, /limite de 2 e-mails par jour/);
      assert.equal(mailer.sent.length, 2);
      assert.equal(usageCounter.total("email"), 2);
      assert.ok([...usageCounter.rows.values()][0].alertedAt, "the first refusal raises the alert once");
    });
  } finally {
    config.emailDailyLimit = original;
  }
});

test("a custom sender name and reply-to are used in the commercial identity", async () => {
  const mailer = fakeMailer(() => ({ id: "p1" }));
  const emitter = { ...EMITTER, emailSenderName: "Atelier Dupont", emailReplyTo: "contact@atelierdupont.ch" };
  const prisma = {
    devis: { findFirst: mockFn(async () => draftDevis()), update: mockFn(async () => draftDevis({ status: "SENT" })) },
    user: { findUnique: mockFn(async () => emitter) },
    emailMessage: { create: emailRecordMock() },
    documentEvent: { create: async () => ({}) },
  };
  const app = await buildDevisApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", headers: SEND_HEADERS, payload: {} });

    assert.equal(response.statusCode, 200);
    assert.equal(mailer.sent[0].from, `Atelier Dupont <${COMMERCIAL_ADDR}>`);
    assert.equal(mailer.sent[0].replyTo, "contact@atelierdupont.ch");
  });
});

test("a devis without a client email and no recipient is rejected before sending", async () => {
  const mailer = fakeMailer(() => ({ id: "nope" }));
  const emailCreate = emailRecordMock();
  const prisma = {
    devis: { findFirst: mockFn(async () => draftDevis({ client: { id: "client-a", name: "Client A", email: null } })), update: mockFn(async () => ({})) },
    user: { findUnique: mockFn(async () => EMITTER) },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
  };
  const app = await buildDevisApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", headers: SEND_HEADERS, payload: {} });

    assert.equal(response.statusCode, 400);
    assert.match(JSON.parse(response.body).error, /adresse email/i);
    assert.equal(mailer.sent.length, 0);
    assert.equal(emailCreate.calls.length, 0);
  });
});

test("a provider failure is recorded as failed, returned as 200 with a failed email, and the status is not changed", async () => {
  // Réponse réelle de Resend quand le domaine d'expédition n'est pas vérifié.
  const raw = 'Resend a répondu 403 : {"statusCode":403,"name":"validation_error","message":"You can only send testing emails to your own email address (owner@example.test)."}';
  const mailer = fakeMailer(() => {
    throw new MailerError(raw, "failed", "configuration");
  });
  const emailCreate = emailRecordMock();
  const artifactUpsert = mockFn(async () => ({}));
  const devisUpdate = mockFn(async () => ({}));
  const prisma = {
    devis: { findFirst: mockFn(async () => draftDevis()), update: devisUpdate },
    user: { findUnique: mockFn(async () => EMITTER) },
    devisArtifact: { upsert: artifactUpsert },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
  };
  const app = await buildDevisApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", headers: SEND_HEADERS, payload: {} });

    // La requête aboutit (200) mais l'email porte le statut « failed » et le
    // motif : un proxy avalant les corps 5xx ne peut plus masquer l'erreur.
    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body);
    assert.equal(body.email.status, "failed");
    // MAIL-04 : une phrase stable, en français ; jamais la réponse brute du
    // fournisseur, qui reste en base pour le support.
    assert.equal(body.email.error, MAIL_FAILURE_MESSAGES.configuration);
    assert.doesNotMatch(response.body, /Resend|403|testing emails|owner@example\.test|errorDetail/);
    // L'intention a été mise en file avant de devenir « failed » ; le statut
    // métier du devis reste inchangé.
    assert.equal(emailCreate.calls[0][0].data.status, "queued");
    assert.ok(!devisUpdate.calls.some((c) => c[0].data.status));
    assert.equal(artifactUpsert.calls.length, 0);
  });
});

test("an already accepted devis is emailed without downgrading its status", async () => {
  const mailer = fakeMailer(() => ({ id: "p1" }));
  const devisUpdate = mockFn(async () => ({}));
  const prisma = {
    devis: { findFirst: mockFn(async () => draftDevis({ status: "ACCEPTED" })), update: devisUpdate },
    user: { findUnique: mockFn(async () => EMITTER) },
    emailMessage: { create: emailRecordMock() },
    documentEvent: { create: async () => ({}) },
  };
  const app = await buildDevisApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", headers: SEND_HEADERS, payload: {} });

    assert.equal(response.statusCode, 200);
    assert.equal(JSON.parse(response.body).devis.status, "accepté");
    assert.ok(!devisUpdate.calls.some((c) => c[0].data.status));
  });
});

test("email history lists past sends, most recent first", async () => {
  const prisma = {
    devis: { findFirst: mockFn(async () => ({ id: "dev-1" })) },
    emailMessage: {
      findMany: mockFn(async () => [
        { id: "e2", docType: "devis", toEmail: "a@b.test", cc: null, subject: "Devis D-2026-0001", status: "sent", providerId: "p2", error: null, createdAt: new Date("2026-07-09T12:00:00Z") },
        { id: "e1", docType: "devis", toEmail: "a@b.test", cc: null, subject: "Devis D-2026-0001", status: "failed", providerId: null, error: "boom", createdAt: new Date("2026-07-08T12:00:00Z") },
      ]),
    },
  };
  const app = await buildDevisApp(prisma, fakeMailer(() => ({ id: null })));

  await withApp(app, async () => {
    const response = await app.inject({ method: "GET", url: "/api/devis/dev-1/emails" });

    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body);
    assert.equal(body.length, 2);
    assert.equal(body[0].id, "e2");
    assert.equal(body[0].status, "sent");
    assert.equal(body[1].error, "boom");
  });
});

// --- Facture ---

async function buildFactureApp(prisma: any, mailer: Mailer) {
  const app = Fastify({ logger: false });
  app.decorate("prisma", withOutboxDefaults(prisma));
  app.addHook("onRequest", async (request) => {
    (request as any).user = { userId: "user-a" };
  });
  await app.register(makeFactureRoutes(async () => FAKE_PDF, mailer), { prefix: "/api/factures" });
  return app;
}

const factureLines = [
  { id: "l1", label: "Design", description: null, quantityMilli: 1000, unitPriceCts: 35000, vatRateCode: null, vatRatePpm: null },
];

function facture(overrides: Record<string, unknown> = {}) {
  return {
    id: "fact-1",
    // Un brouillon n'a pas de numéro : il est attribué à l'émission.
    number: null,
    kind: "INVOICE",
    status: "DRAFT",
    amountCts: 35000,
    currency: "CHF",
    issuedAt: null,
    snapshot: null,
    relatedFactureId: null,
    clientId: "client-a",
    userId: "user-a",
    devisId: null,
    date: "01.07.2026",
    payment: "À réception",
    legal: null,
    subtitle: null,
    showSubtitle: false,
    pdfSettings: null,
    publicToken: "tok-fac-1",
    client: { id: "client-a", name: "Client A", contact: "Jean", email: "jean@client.test", addressLine1: "Grand-Rue 10", postalCode: "1200", city: "Genève" },
    devis: null,
    lines: factureLines,
    ...overrides,
  };
}

test("sending a draft facture is rejected until the explicit issue command", async () => {
  const mailer = fakeMailer(() => ({ id: "provider-fact" }));
  const prisma = {
    facture: { findFirst: mockFn(async () => facture()) },
  };
  const app = await buildFactureApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/factures/fact-1/send", payload: {} });

    assert.equal(response.statusCode, 409);
    assert.match(JSON.parse(response.body).error, /émise explicitement/);
    assert.equal(mailer.sent.length, 0);
  });
});

test("sending an already issued paid facture reuses the frozen PDF and keeps the paid status", async () => {
  const mailer = fakeMailer(() => ({ id: "p1" }));
  const artifactCreate = mockFn(async (args: any) => args.data);
  const factureUpdate = mockFn(async (args: any) => ({ ...facture(), ...args.data }));
  const paid = facture({ status: "PAID", issuedAt: new Date("2026-07-01T10:00:00Z"), snapshot: { version: 1 } });
  const prisma = {
    facture: {
      findFirst: mockFn(async (args: any) => (args?.select ? { id: "fact-1" } : paid)),
      update: factureUpdate,
    },
    factureArtifact: {
      create: artifactCreate,
      findFirst: mockFn(async () => ({ pdf: new Uint8Array(FAKE_PDF) })),
    },
    user: { findUnique: mockFn(async () => EMITTER) },
    documentSettings: { findUnique: mockFn(async () => null) },
    emailMessage: { create: emailRecordMock() },
    documentEvent: { create: async () => ({}) },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const app = await buildFactureApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/factures/fact-1/send", headers: SEND_HEADERS, payload: {} });

    assert.equal(response.statusCode, 200);
    // Déjà émise : aucun nouvel artifact, statut « payée » préservé (l'ajout
    // d'un accès public versionné ne touche pas au statut).
    assert.equal(artifactCreate.calls.length, 0);
    assert.equal(JSON.parse(response.body).facture.status, "payée");
    assert.ok(!factureUpdate.calls.some((c) => c[0].data.status));
  });
});

test("a non-conforming facture is refused with 422 and never emailed", async () => {
  const mailer = fakeMailer(() => ({ id: "nope" }));
  const emailCreate = emailRecordMock();
  let issuanceToken: string | null = null;
  const prisma = {
    facture: {
      findFirst: mockFn(async (args: any) => {
        if (args?.where?.issuanceToken && args.where.issuanceToken !== issuanceToken) return null;
        return facture({ issuanceToken, client: { id: "client-a", name: "Client A", email: "jean@client.test" } });
      }),
      updateMany: mockFn(async (args: any) => {
        issuanceToken = args.data.issuanceToken ?? null;
        return { count: 1 };
      }),
      update: mockFn(async () => ({})),
    },
    factureArtifact: { create: mockFn(async () => ({})), findFirst: mockFn(async () => null) },
    // Émetteur CH assujetti sans numéro TVA ni adresse complète → non conforme.
    user: { findUnique: mockFn(async () => ({ id: "user-a", name: "Alex", countryCode: "CH", vatRegime: "REEL", email: "alex@studio.test" })) },
    documentSettings: { findUnique: mockFn(async () => null) },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
    // Compteur de numéros vide : l'émission prévoit le premier numéro.
    $queryRaw: async () => [],
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const app = await buildFactureApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/factures/fact-1/issue", payload: {} });

    assert.equal(response.statusCode, 422);
    assert.ok(Array.isArray(JSON.parse(response.body).issues));
    assert.equal(mailer.sent.length, 0);
    assert.equal(emailCreate.calls.length, 0);
  });
});
