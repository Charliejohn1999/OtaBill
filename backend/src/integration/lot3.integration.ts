import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import Fastify from "fastify";
import { PrismaClient } from "@prisma/client";
import { derivePublicToken, hashPublicToken, publicDocumentUrl } from "../domain/publicToken.js";
import { sendDocumentEmail } from "../domain/sendDocument.js";
import { makePublicRoutes } from "../routes/public.js";
import { makeWebhookRoutes } from "../routes/webhooks.js";

const enabled = process.env.RUN_DB_INTEGRATION === "1";
const integration = enabled ? test : test.skip;
const prisma = new PrismaClient();
const runId = randomUUID().slice(0, 8);
const linkSecret = "integration-public-link-secret-32-chars";
const webhookSecret = "whsec_" + Buffer.from("integration-webhook-secret").toString("base64");
let user: any;
let client: any;
let devis: any;

before(async () => {
  if (!enabled) return;
  user = await prisma.user.create({
    data: {
      email: `lot3-${runId}@integration.test`,
      passwordHash: "integration-only",
      name: "Test Lot 3",
      initials: "T3",
      company: "OtaBill Email Integration",
      defaultCurrency: "CHF",
    },
  });
  client = await prisma.client.create({
    data: { userId: user.id, name: "Client Email", email: `client-${runId}@integration.test` },
  });
  devis = await prisma.devis.create({
    data: {
      userId: user.id,
      clientId: client.id,
      number: `D-2030-${runId}`,
      amountCts: 19900,
      currency: "CHF",
      status: "DRAFT",
      lines: { create: [{ label: "Audit email", quantityMilli: 1000, unitPriceCts: 19900 }] },
    },
    include: { client: true },
  });
});

after(async () => {
  if (enabled && user?.id) await prisma.user.delete({ where: { id: user.id } }).catch(() => undefined);
  await prisma.$disconnect();
});

function tokenFor(idempotencyKey: string) {
  return derivePublicToken(linkSecret, { userId: user.id, docType: "devis", docId: devis.id, idempotencyKey });
}

function sendInput(idempotencyKey: string, pdf: Buffer) {
  const token = tokenFor(idempotencyKey);
  return {
    docType: "devis" as const,
    doc: { id: devis.id, number: devis.number, amountCts: devis.amountCts, currency: devis.currency },
    emitter: user,
    client,
    pdf,
    body: { subject: "Votre devis", message: "Bonjour, voici votre devis." },
    idempotencyKey,
    publicUrl: publicDocumentUrl("https://integration.test", token),
    publicAccess: { tokenHash: hashPublicToken(token) },
  };
}

integration("email outbox, versioned public links, and replayed webhooks are idempotent on PostgreSQL", async () => {
  let providerCalls = 0;
  const mailer = {
    provider: "resend",
    async send() {
      providerCalls += 1;
      return { id: `provider-lot3-${runId}-${providerCalls}` };
    },
  };
  const keyA = `integration-send-a-${runId}`;
  const pdfA = Buffer.from(`%PDF-lot3-a-${runId}`);
  const first = await sendDocumentEmail(prisma, user.id, mailer, sendInput(keyA, pdfA));
  const replay = await sendDocumentEmail(prisma, user.id, mailer, sendInput(keyA, pdfA));
  assert.equal(first.sent, true);
  assert.equal(replay.replayed, true);
  assert.equal(providerCalls, 1);
  assert.equal(await prisma.emailMessage.count({ where: { userId: user.id, idempotencyKey: keyA } }), 1);

  const keyB = `integration-send-b-${runId}`;
  const pdfB = Buffer.from(`%PDF-lot3-b-${runId}`);
  await sendDocumentEmail(prisma, user.id, mailer, sendInput(keyB, pdfB));
  assert.equal(providerCalls, 2);
  assert.equal(await prisma.publicDocumentAccess.count({ where: { userId: user.id, devisId: devis.id } }), 2);

  const publicApp = Fastify({ logger: false });
  publicApp.decorate("prisma", prisma);
  await publicApp.register(makePublicRoutes(), { prefix: "/api/public" });
  await publicApp.ready();
  try {
    assert.equal((await publicApp.inject({ method: "GET", url: `/api/public/documents/${tokenFor(keyA)}` })).statusCode, 200);
    assert.equal((await publicApp.inject({ method: "GET", url: `/api/public/documents/${tokenFor(keyB)}` })).statusCode, 200);
    assert.equal((await publicApp.inject({ method: "GET", url: `/api/public/documents/${tokenFor(keyA)}/pdf` })).rawPayload.toString(), pdfA.toString());
    assert.equal((await publicApp.inject({ method: "GET", url: `/api/public/documents/${tokenFor(keyB)}/pdf` })).rawPayload.toString(), pdfB.toString());
  } finally {
    await publicApp.close();
  }

  const webhookApp = Fastify({ logger: false });
  webhookApp.decorate("prisma", prisma);
  await webhookApp.register(makeWebhookRoutes({ resendSecret: webhookSecret }), { prefix: "/api/webhooks" });
  await webhookApp.ready();
  try {
    const body = JSON.stringify({
      type: "email.delivered",
      created_at: "2030-01-01T12:00:00Z",
      data: { email_id: first.record.providerId },
    });
    const eventId = `evt-lot3-${runId}`;
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = "v1," + createHmac("sha256", Buffer.from(webhookSecret.slice(6), "base64"))
      .update(`${eventId}.${timestamp}.${body}`).digest("base64");
    const headers = {
      "content-type": "application/json",
      "svix-id": eventId,
      "svix-timestamp": timestamp,
      "svix-signature": signature,
    };
    assert.equal((await webhookApp.inject({ method: "POST", url: "/api/webhooks/email/resend", headers, payload: body })).statusCode, 200);
    assert.equal((await webhookApp.inject({ method: "POST", url: "/api/webhooks/email/resend", headers, payload: body })).statusCode, 200);
  } finally {
    await webhookApp.close();
  }
  assert.equal(await prisma.documentEvent.count({
    where: { devisId: devis.id, type: "DELIVERED", dedupeKey: `DELIVERED:${first.record.id}` },
  }), 1);
});
