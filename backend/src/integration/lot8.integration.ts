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

before(async () => {
  if (!enabled) return;
  await prisma.$connect();
  const user = await prisma.user.create({
    data: {
      email: `lot8-${runId}@example.test`, passwordHash: "not-used", name: "Lot Eight", initials: "L8",
      emailVerified: true, defaultCurrency: "CHF", countryCode: "CH", paymentTerms: "30 jours", legalMentions: "CHE-123.456.789 TVA",
    },
  });
  userId = user.id;
  const client = await prisma.client.create({ data: { userId, name: "Client IA" } });
  clientId = client.id;
  await prisma.session.create({ data: { userId, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 60_000) } });
  app = buildApp();
  await app.ready();
});

after(async () => {
  if (!enabled) return;
  await app?.close();
  await deleteIntegrationTenants(prisma, userId ? [userId] : []);
  await prisma.$disconnect();
});

function inject(options: Record<string, unknown>) {
  return app!.inject({ ...options, headers: { cookie: `otabill_session=${token}` } });
}

test("the legacy generic tool execution surface is absent", { skip: !enabled }, async () => {
  const list = await inject({ method: "GET", url: "/api/tools" });
  const execute = await inject({ method: "POST", url: "/api/tools/generate_pdf/execute", payload: {} });
  assert.equal(list.statusCode, 404);
  assert.equal(execute.statusCode, 404);
});

test("AI creates only a validated account-currency draft and requires a real quote before use", { skip: !enabled }, async () => {
  const beforeCount = await prisma.aiDraft.count({ where: { userId } });
  const foreign = await inject({ method: "POST", url: "/api/ai/draft-devis", payload: { description: "Audit sécurité complet à 1200 EUR" } });
  assert.equal(foreign.statusCode, 400);
  assert.equal(await prisma.aiDraft.count({ where: { userId } }), beforeCount);

  const extraAction = await inject({
    method: "POST", url: "/api/ai/draft-devis",
    payload: { description: "Audit sécurité complet à 1200 CHF", action: "send_invoice" },
  });
  assert.equal(extraAction.statusCode, 400);

  const response = await inject({ method: "POST", url: "/api/ai/draft-devis", payload: { description: "Audit sécurité complet à 1200 CHF" } });
  assert.equal(response.statusCode, 200);
  const draft = response.json().draft;
  assert.equal(draft.result.currency, "CHF");
  assert.equal(draft.result.quote.total, 1200);
  assert.equal(draft.result.quote.paymentTerms, "30 jours");
  assert.equal(draft.result.quote.legalMentions, "CHE-123.456.789 TVA");
  assert.equal(Object.hasOwn(draft.result, "action"), false);

  const premature = await inject({ method: "PATCH", url: `/api/ai/drafts/${draft.id}/use`, payload: {} });
  assert.equal(premature.statusCode, 400);
  assert.equal((await prisma.aiDraft.findUniqueOrThrow({ where: { id: draft.id } })).status, "draft");

  const devis = await prisma.devis.create({
    data: { userId, clientId, number: `D-L8-${runId.slice(0, 8)}`, amountCts: 120000, currency: "CHF" },
  });
  const used = await inject({ method: "PATCH", url: `/api/ai/drafts/${draft.id}/use`, payload: { devisId: devis.id } });
  assert.equal(used.statusCode, 200);
  assert.equal(used.json().devisId, devis.id);
  assert.equal((await prisma.aiDraft.findUniqueOrThrow({ where: { id: draft.id } })).status, "used");
});
