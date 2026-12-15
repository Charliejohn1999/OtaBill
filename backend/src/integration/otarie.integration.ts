import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import { runOtarieTool, type OtarieToolContext } from "../services/otarie/tools.js";
import { deleteIntegrationTenants } from "./testCleanup.js";
import { hashSessionToken } from "../services/sessions.js";
import { buildApp } from "../app.js";
import { overrideOtarieModelTurn } from "../routes/aiChat.js";
import type { TurnRequest } from "../services/otarie/chat.js";

// Outils d'Otarie IA sur PostgreSQL réel : lecture limitée au tenant,
// propositions validées côté serveur, aucun document métier créé.
const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const runId = randomUUID();
const userIds: string[] = [];
let ctxA: OtarieToolContext;
let ctxB: OtarieToolContext;
let clientA = "";
let clientB = "";
let lateInvoiceA = "";
let draftInvoiceA = "";
let acceptedQuoteA = "";
let quoteNumberA = "";

async function createTenant(label: string) {
  const user = await prisma.user.create({
    data: { email: `otarie-${label}-${runId}@example.test`, passwordHash: "not-used", name: `Otarie ${label}`, initials: "OT", emailVerified: true, defaultCurrency: "CHF", countryCode: "CH" },
  });
  userIds.push(user.id);
  return user.id;
}

const ctxFor = (userId: string): OtarieToolContext => ({ prisma, userId, currency: "CHF", paymentTerms: "30 jours", prompt: "Prépare un devis", now: new Date() });
const parse = (content: string) => JSON.parse(content);

before(async () => {
  if (!enabled) return;
  await prisma.$connect();
  const userA = await createTenant("a");
  const userB = await createTenant("b");
  ctxA = ctxFor(userA);
  ctxB = ctxFor(userB);
  clientA = (await prisma.client.create({ data: { userId: userA, name: "Atelier Dupuis", email: "secret@dupuis.test", phone: "+41 22 555 00 00", city: "Genève" } })).id;
  clientB = (await prisma.client.create({ data: { userId: userB, name: "Autre tenant SA" } })).id;

  const line = { label: "Audit SEO", quantityMilli: 1000, unitPriceCts: 45000, unit: "flat" };
  const late = await prisma.facture.create({
    data: { userId: userA, clientId: clientA, number: `F-OT-${runId.slice(0, 6)}-1`, status: "DRAFT", amountCts: 45000, currency: "CHF", lines: { create: [line] } },
  });
  await prisma.facture.update({ where: { id: late.id }, data: { status: "SENT", issuedAt: new Date(), dueDate: new Date(Date.now() - 5 * 86_400_000) } });
  lateInvoiceA = late.id;
  draftInvoiceA = (await prisma.facture.create({
    data: { userId: userA, clientId: clientA, number: `F-OT-${runId.slice(0, 6)}-2`, status: "DRAFT", amountCts: 45000, currency: "CHF", lines: { create: [line] } },
  })).id;
  quoteNumberA = `D-OT-${runId.slice(0, 6)}-1`;
  // Les lignes ne s'écrivent que sur un brouillon (garde-fou en base).
  acceptedQuoteA = (await prisma.devis.create({
    data: { userId: userA, clientId: clientA, number: quoteNumberA, status: "DRAFT", amountCts: 45000, currency: "CHF", subtitle: "Refonte du site", lines: { create: [line] } },
  })).id;
  await prisma.devis.update({ where: { id: acceptedQuoteA }, data: { status: "ACCEPTED" } });
});

after(async () => {
  if (!enabled) return;
  await deleteIntegrationTenants(prisma, userIds);
  await prisma.$disconnect();
});

test("read tools only see the tenant's data and never send contact details", { skip: !enabled }, async () => {
  const clients = parse((await runOtarieTool("search_clients", { query: "dupuis" }, ctxA)).content);
  assert.equal(clients.length, 1);
  assert.equal(clients[0].name, "Atelier Dupuis");
  assert.equal(clients[0].overdueInvoices, 1);
  const raw = JSON.stringify(clients);
  assert.ok(!raw.includes("secret@dupuis.test") && !raw.includes("555"));

  assert.equal(parse((await runOtarieTool("search_clients", { query: "dupuis" }, ctxB)).content).length, 0);
  const foreign = await runOtarieTool("get_document", { type: "quote", number: quoteNumberA }, ctxB);
  assert.equal(foreign.isError, true);

  const late = parse((await runOtarieTool("list_invoices", { status: "en retard" }, ctxA)).content);
  assert.deepEqual(late.map((row: { id: string }) => row.id), [lateInvoiceA]);
  assert.equal(late[0].status, "en retard");
  assert.equal(late[0].daysLate, 5);

  const doc = parse((await runOtarieTool("get_document", { type: "quote", number: quoteNumberA.toLowerCase() }, ctxA)).content);
  assert.equal(doc.title, "Refonte du site");
  assert.equal(doc.lines[0].unitPrice, 450);
});

test("invalid tool input is rejected before any database access", { skip: !enabled }, async () => {
  const outcome = await runOtarieTool("list_quotes", { status: "gagné", drop: "table" }, ctxA);
  assert.equal(outcome.isError, true);
  assert.match(outcome.content, /INVALID_INPUT/);
  assert.equal((await runOtarieTool("delete_everything", {}, ctxA)).isError, true);
});

test("proposals are validated and only prepare drafts for the user to confirm", { skip: !enabled }, async () => {
  const quoteCount = await prisma.devis.count({ where: { userId: ctxA.userId } });
  const quote = await runOtarieTool("propose_quote", {
    clientId: clientA, title: "Maintenance", lines: [{ label: "Maintenance mensuelle", quantity: 3, unitPrice: 120, unit: "hour" }],
  }, ctxA);
  assert.equal(quote.proposal?.kind, "quote");
  assert.equal(quote.proposal?.kind === "quote" && quote.proposal.total, 360);
  assert.equal(await prisma.devis.count({ where: { userId: ctxA.userId } }), quoteCount);
  const draft = await prisma.aiDraft.findFirstOrThrow({ where: { id: quote.proposal?.kind === "quote" ? quote.proposal.draftId : "" } });
  assert.equal(draft.userId, ctxA.userId);
  assert.equal(draft.status, "draft");

  assert.equal((await runOtarieTool("propose_quote", { clientId: clientB, title: "X", lines: [{ label: "Y", quantity: 1, unitPrice: 1 }] }, ctxA)).isError, true);

  assert.equal((await runOtarieTool("propose_invoice_reminder", { invoiceId: lateInvoiceA }, ctxA)).proposal?.kind, "reminder");
  assert.equal((await runOtarieTool("propose_invoice_reminder", { invoiceId: draftInvoiceA }, ctxA)).isError, true);
  assert.equal((await runOtarieTool("propose_invoice_reminder", { invoiceId: lateInvoiceA }, ctxB)).isError, true);

  assert.equal((await runOtarieTool("propose_invoice_from_quote", { quoteId: acceptedQuoteA }, ctxA)).proposal?.kind, "invoice_from_quote");
  assert.equal((await runOtarieTool("propose_invoice_from_quote", { quoteId: acceptedQuoteA }, ctxB)).isError, true);
});

test("the account summary is the dashboard summary", { skip: !enabled }, async () => {
  const summary = parse((await runOtarieTool("get_account_summary", {}, ctxA)).content);
  assert.equal(summary.overdue.count, 1);
  assert.equal(summary.todo.toInvoiceCount, 1);
  assert.equal(summary.todo.quotesToInvoice[0].number, quoteNumberA);
});

// Route de conversation complète, avec un modèle simulé (aucun appel réseau).

test("a conversation streams, persists and is replayed exactly, per tenant", { skip: !enabled }, async () => {
  const tokenA = randomBytes(32).toString("base64url");
  const tokenB = randomBytes(32).toString("base64url");
  await prisma.session.create({ data: { userId: ctxA.userId, tokenHash: hashSessionToken(tokenA), expiresAt: new Date(Date.now() + 60_000) } });
  await prisma.session.create({ data: { userId: ctxB.userId, tokenHash: hashSessionToken(tokenB), expiresAt: new Date(Date.now() + 60_000) } });
  const app = buildApp();
  await app.ready();
  const as = (token: string) => (options: Record<string, unknown>) => app.inject({ ...options, headers: { cookie: `otabill_session=${token}`, origin: "http://localhost:5173" } });
  const asA = as(tokenA);
  const asB = as(tokenB);

  const requests: TurnRequest[] = [];
  const replies: unknown[][] = [
    [{ type: "tool_use", id: "t1", name: "propose_invoice_reminder", input: { invoiceId: lateInvoiceA } }],
    [{ type: "text", text: "Relance prête pour la facture en retard." }],
    [{ type: "text", text: "Avec plaisir." }],
  ];
  overrideOtarieModelTurn(async (request, onText) => {
    requests.push(structuredClone(request));
    const content = replies.shift()!;
    for (const block of content as Array<{ type: string; text?: string }>) if (block.type === "text") onText(block.text!);
    const stop = content.some((block) => (block as { type: string }).type === "tool_use") ? "tool_use" : "end_turn";
    return { id: "m", type: "message", role: "assistant", model: "m", content, stop_reason: stop, stop_sequence: null, usage: {} } as never;
  });
  try {
    const status = await asA({ method: "GET", url: "/api/ai/chat/status" });
    assert.equal(status.json().enabled, true);

    const first = await asA({ method: "POST", url: "/api/ai/chat", payload: { message: "Relance le client en retard, mon email est moi@exemple.test" } });
    assert.equal(first.statusCode, 200);
    assert.match(String(first.headers["content-type"]), /text\/event-stream/);
    const events = first.body.split("\n\n").filter(Boolean).map((chunk) => JSON.parse(chunk.replace(/^data: /, "")));
    assert.deepEqual(events.map((event) => event.type), ["conversation", "tool", "proposal", "text", "done"]);
    assert.equal(events[2].proposal.kind, "reminder");
    const conversationId = events[0].id;

    // L'email saisi n'est pas transmis au modèle.
    assert.ok(!JSON.stringify(requests[0].messages).includes("moi@exemple.test"));

    const second = await asA({ method: "POST", url: "/api/ai/chat", payload: { conversationId, message: "Merci" } });
    assert.match(second.body, /"done"/);
    // Deuxième message : l'historique du premier est rejoué tel quel.
    const replayed = requests[2].messages;
    assert.equal(replayed.length, 5);
    assert.deepEqual(replayed.slice(0, 4), [...requests[1].messages, { role: "assistant", content: [{ type: "text", text: "Relance prête pour la facture en retard." }] }]);

    const shown = (await asA({ method: "GET", url: `/api/ai/conversations/${conversationId}` })).json();
    assert.deepEqual(shown.messages.map((item: { role: string }) => item.role), ["user", "assistant", "user", "assistant"]);
    assert.equal(shown.messages[1].proposals[0].kind, "reminder");

    assert.equal((await asB({ method: "GET", url: `/api/ai/conversations/${conversationId}` })).statusCode, 404);
    assert.equal((await asB({ method: "POST", url: "/api/ai/chat", payload: { conversationId, message: "x" } })).statusCode, 404);
    assert.equal((await asA({ method: "GET", url: "/api/ai/conversations" })).json()[0].id, conversationId);
    assert.equal((await asA({ method: "DELETE", url: `/api/ai/conversations/${conversationId}` })).statusCode, 204);
    assert.equal((await asA({ method: "GET", url: `/api/ai/conversations/${conversationId}` })).statusCode, 404);

    overrideOtarieModelTurn(null);
    if (!process.env.ANTHROPIC_API_KEY) {
      assert.equal((await asA({ method: "POST", url: "/api/ai/chat", payload: { message: "x" } })).statusCode, 503);
    }
  } finally {
    overrideOtarieModelTurn(null);
    await app.close();
  }
});
