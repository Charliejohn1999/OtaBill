import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import type { FastifyInstance } from "fastify";
import { makeDevisRoutes } from "./devis.js";
import { makeFactureRoutes } from "./factures.js";
import type { Mail, Mailer, MailResult } from "../services/mailer.js";
import { MailerError } from "../services/mailer.js";
import { config } from "../config.js";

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

function emailRecordMock() {
  return mockFn(async (args: any) => ({ id: "email-1", createdAt: new Date("2026-07-09T12:00:00Z"), ...args.data }));
}

const EMITTER = { id: "user-a", name: "Alex", company: "Studio", email: "alex@studio.test", defaultCurrency: "CHF" };

// --- Devis ---

async function buildDevisApp(prisma: any, mailer: Mailer) {
  // Défauts pour le flux de partage public (tokens/artefact) ; surchargeables.
  const withDefaults = {
    devisArtifact: { upsert: async () => ({}) },
    devisAcceptance: { findUnique: async () => null },
    publicDocumentToken: { create: async () => ({}), updateMany: async () => ({ count: 0 }) },
    ...prisma,
  };
  const app = Fastify({ logger: false });
  app.decorate("prisma", withDefaults);
  app.addHook("onRequest", async (request) => {
    (request as any).user = { userId: "user-a" };
  });
  await app.register(makeDevisRoutes(mailer, async () => FAKE_PDF), { prefix: "/api/devis" });
  return app;
}

function draftDevis(overrides: Record<string, unknown> = {}) {
  return {
    id: "dev-1",
    number: "D-2026-0001",
    status: "DRAFT",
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
  const devisUpdate = mockFn(async (args: any) => draftDevis({ status: args.data.status }));
  const prisma = {
    devis: { findFirst: mockFn(async () => draftDevis()), update: devisUpdate },
    user: { findUnique: mockFn(async () => EMITTER) },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
  };
  const app = await buildDevisApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", payload: {} });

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
    assert.equal(mailer.sent[0].attachments?.[0].filename, "D-2026-0001.pdf");
    assert.equal(mailer.sent[0].attachments?.[0].content.toString(), FAKE_PDF.toString());

    // Historique enregistré en « sent », statut passé à SENT.
    assert.equal(emailCreate.calls[0][0].data.status, "sent");
    assert.ok(devisUpdate.calls.some((c) => c[0].data.status === "SENT"));
    // Traçabilité : le From/Reply-To exact envoyé est persisté sur le record.
    assert.equal(emailCreate.calls[0][0].data.fromHeader, `Studio <${COMMERCIAL_ADDR}>`);
    assert.equal(emailCreate.calls[0][0].data.replyTo, "alex@studio.test");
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
      payload: { to: "autre@client.test", subject: "Votre devis", message: "Bonjour,\n\nCi-joint.", ccSelf: true },
    });

    assert.equal(response.statusCode, 200);
    assert.equal(mailer.sent[0].to, "autre@client.test");
    assert.equal(mailer.sent[0].subject, "Votre devis");
    assert.deepEqual(mailer.sent[0].cc, ["alex@studio.test"]);
    assert.equal(emailCreate.calls[0][0].data.toEmail, "autre@client.test");
    assert.equal(emailCreate.calls[0][0].data.cc, "alex@studio.test");
  });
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
    const response = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", payload: {} });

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
    const response = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", payload: {} });

    assert.equal(response.statusCode, 400);
    assert.match(JSON.parse(response.body).error, /adresse email/i);
    assert.equal(mailer.sent.length, 0);
    assert.equal(emailCreate.calls.length, 0);
  });
});

test("a provider failure is recorded as failed, returned as 200 with a failed email, and the status is not changed", async () => {
  const mailer = fakeMailer(() => {
    throw new MailerError("Resend a répondu 403 : domaine non vérifié");
  });
  const emailCreate = emailRecordMock();
  const devisUpdate = mockFn(async () => ({}));
  const prisma = {
    devis: { findFirst: mockFn(async () => draftDevis()), update: devisUpdate },
    user: { findUnique: mockFn(async () => EMITTER) },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
  };
  const app = await buildDevisApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", payload: {} });

    // La requête aboutit (200) mais l'email porte le statut « failed » et le
    // motif : un proxy avalant les corps 5xx ne peut plus masquer l'erreur.
    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body);
    assert.equal(body.email.status, "failed");
    assert.match(body.email.error, /domaine non vérifié/);
    // Tentative tracée en « failed », statut du devis inchangé (la rotation du
    // token public ne touche pas au statut).
    assert.equal(emailCreate.calls[0][0].data.status, "failed");
    assert.ok(!devisUpdate.calls.some((c) => c[0].data.status));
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
    const response = await app.inject({ method: "POST", url: "/api/devis/dev-1/send", payload: {} });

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
  const withDefaults = { publicDocumentToken: { create: async () => ({}) }, ...prisma };
  const app = Fastify({ logger: false });
  app.decorate("prisma", withDefaults);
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
    number: "F-2026-0001",
    kind: "INVOICE",
    status: "DRAFT",
    amountCts: 35000,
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

test("sending a draft facture issues it (frozen artifact) then emails that PDF and moves to SENT", async () => {
  const mailer = fakeMailer(() => ({ id: "provider-fact" }));
  const emailCreate = emailRecordMock();
  const artifactCreate = mockFn(async (args: any) => args.data);
  let issued = false;
  const factureUpdate = mockFn(async (args: any) => {
    if (args.data.issuedAt) issued = true;
    return { ...facture(), ...args.data, issuedAt: issued ? new Date("2026-07-09T12:00:00Z") : null };
  });
  const prisma = {
    facture: {
      // Après émission, findFirst renvoie une facture émise (issuedAt posé).
      findFirst: mockFn(async (args: any) => {
        if (args?.select) return { id: "fact-1" };
        return issued ? facture({ issuedAt: new Date("2026-07-09T12:00:00Z") }) : facture();
      }),
      update: factureUpdate,
    },
    factureArtifact: {
      create: artifactCreate,
      findFirst: mockFn(async () => ({ pdf: new Uint8Array(FAKE_PDF) })),
    },
    user: { findUnique: mockFn(async () => ({ ...EMITTER, address: "Rue 1", postalCode: "1000", city: "Lausanne", countryCode: "CH", vatRegime: "FRANCHISE" })) },
    documentSettings: { findUnique: mockFn(async () => null) },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const app = await buildFactureApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/factures/fact-1/send", payload: {} });

    assert.equal(response.statusCode, 200);
    const body = JSON.parse(response.body);
    // Émission : un artifact figé a été créé.
    assert.equal(artifactCreate.calls.length, 1);
    // Le PDF envoyé est le PDF figé de l'artifact.
    assert.equal(mailer.sent[0].attachments?.[0].content.toString(), FAKE_PDF.toString());
    assert.equal(mailer.sent[0].attachments?.[0].filename, "F-2026-0001.pdf");
    // Même identité commerciale sur les factures.
    assert.equal(mailer.sent[0].from, `Studio <${COMMERCIAL_ADDR}>`);
    assert.equal(mailer.sent[0].replyTo, "alex@studio.test");
    assert.equal(body.email.status, "sent");
    assert.equal(body.facture.status, "envoyée");
    // La mise à jour finale de statut passe la facture à SENT.
    assert.ok(factureUpdate.calls.some((c) => c[0].data.status === "SENT"));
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
    const response = await app.inject({ method: "POST", url: "/api/factures/fact-1/send", payload: {} });

    assert.equal(response.statusCode, 200);
    // Déjà émise : aucun nouvel artifact, statut « payée » préservé (la rotation
    // du token public ne touche pas au statut).
    assert.equal(artifactCreate.calls.length, 0);
    assert.equal(JSON.parse(response.body).facture.status, "payée");
    assert.ok(!factureUpdate.calls.some((c) => c[0].data.status));
  });
});

test("a non-conforming facture is refused with 422 and never emailed", async () => {
  const mailer = fakeMailer(() => ({ id: "nope" }));
  const emailCreate = emailRecordMock();
  const prisma = {
    facture: {
      findFirst: mockFn(async (args: any) => (args?.select ? { id: "fact-1" } : facture({ client: { id: "client-a", name: "Client A", email: "jean@client.test" } }))),
      update: mockFn(async () => ({})),
    },
    factureArtifact: { create: mockFn(async () => ({})), findFirst: mockFn(async () => null) },
    // Émetteur CH assujetti sans numéro TVA ni adresse complète → non conforme.
    user: { findUnique: mockFn(async () => ({ id: "user-a", name: "Alex", countryCode: "CH", vatRegime: "REEL", email: "alex@studio.test" })) },
    documentSettings: { findUnique: mockFn(async () => null) },
    emailMessage: { create: emailCreate },
    documentEvent: { create: async () => ({}) },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const app = await buildFactureApp(prisma, mailer);

  await withApp(app, async () => {
    const response = await app.inject({ method: "POST", url: "/api/factures/fact-1/send", payload: {} });

    assert.equal(response.statusCode, 422);
    assert.ok(Array.isArray(JSON.parse(response.body).issues));
    assert.equal(mailer.sent.length, 0);
    assert.equal(emailCreate.calls.length, 0);
  });
});
