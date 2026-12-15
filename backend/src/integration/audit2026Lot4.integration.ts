import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "../app.js";
import { config } from "../config.js";
import { overrideOtarieModelTurn } from "../routes/aiChat.js";
import { deliverQuoteEmail } from "../services/documentDelivery.js";
import { overrideLogoHttp, overrideSiteSearch } from "../services/clientLogo.js";
import type { Mail } from "../services/mailer.js";
import { AI_CONVERSATION_PURGE_DAYS, runMaintenance } from "../services/maintenance.js";
import { handleMcpMessage, MCP_WRITE_LIMIT, type McpContext } from "../services/mcp/server.js";
import { hashSessionToken } from "../services/sessions.js";
import { dayPeriod, monthPeriod, shortPeriod, takeUsage, usageCount } from "../services/usage.js";
import { deleteIntegrationTenants } from "./testCleanup.js";

// Audit de décembre 2026, lot 4 (sécurité et assistant) : un test par constat,
// sur l'application réelle et PostgreSQL.

const enabled = process.env.RUN_DB_INTEGRATION === "1" && Boolean(process.env.DATABASE_URL);
const prisma = new PrismaClient();
const token = randomBytes(32).toString("base64url");
const runId = randomUUID();
let app: ReturnType<typeof buildApp>;
let userId = "", clientId = "";
const inject = (options: any) => app.inject({ ...options, headers: { cookie: `otabill_session=${token}`, origin: "http://localhost:5173", ...options.headers } });

// Remet une valeur de configuration à la fin du test.
function withConfig<K extends keyof typeof config>(t: { after: (fn: () => void) => void }, key: K, value: (typeof config)[K]) {
  const original = config[key];
  config[key] = value;
  t.after(() => { config[key] = original; });
}

async function draftQuote(label: string) {
  return prisma.devis.create({
    data: {
      userId, clientId, number: `D-L4-${runId.slice(0, 6)}-${label}`, status: "DRAFT", amountCts: 10000, currency: "CHF",
      lines: { create: [{ label: "Conseil", quantityMilli: 1000, unitPriceCts: 10000, unit: "flat" }] },
    },
    include: { client: true },
  });
}

before(async () => {
  if (!enabled) return;
  const user = await prisma.user.create({ data: {
    email: `audit-lot4-${runId}@example.test`, passwordHash: "unused", emailVerified: true,
    name: "Audit lot 4", initials: "A4", company: "Audit SA", address: "Rue du Test 1", postalCode: "1000",
    city: "Lausanne", country: "CH", countryCode: "CH", vatRegime: "FRANCHISE", defaultCurrency: "CHF",
    iban: "CH9300762011623852957",
  } });
  userId = user.id;
  clientId = (await prisma.client.create({ data: { userId, name: "Client lot 4", email: "client@lot4.test", country: "CH" } })).id;
  await prisma.session.create({ data: { userId, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 3_600_000) } });
  app = buildApp();
  await app.ready();
});

after(async () => {
  if (!enabled) return;
  overrideOtarieModelTurn(null);
  overrideLogoHttp(null);
  overrideSiteSearch(null);
  await app.close();
  await deleteIntegrationTenants(prisma, [userId]);
  await prisma.$disconnect();
});

// SEC-03 : plafond quotidien d'e-mails par compte, tenu par la base.
test("SEC-03 the account's daily e-mail limit holds under concurrency, and a replayed send is not counted twice", { skip: !enabled }, async (t) => {
  // Le compteur lui-même : vingt prises simultanées, cinq accordées.
  const key = { userId, kind: "mcp_write" as const, scope: `race-${runId}`, period: dayPeriod(new Date()) };
  const taken = await Promise.all(Array.from({ length: 20 }, () => takeUsage(prisma, key, 5)));
  assert.equal(taken.filter(Boolean).length, 5);
  assert.equal(await usageCount(prisma, key), 5);

  withConfig(t, "emailDailyLimit", 2);
  const sent: Mail[] = [];
  const mailer = { provider: "test", send: async (mail: Mail) => { sent.push(mail); return { id: `p-${sent.length}` }; } };
  const renderPdf = async () => Buffer.from("%PDF-lot4");
  const emailKey = { userId, kind: "email" as const, period: dayPeriod(new Date()) };
  const before = await usageCount(prisma, emailKey);
  assert.equal(before, 0);

  const first = await draftQuote("a");
  await deliverQuoteEmail({ prisma, mailer, renderPdf }, userId, first, `lot4-mail-a-${runId}`);
  // Même intention rejouée : aucun second e-mail, aucune unité de plus.
  const replay = await deliverQuoteEmail({ prisma, mailer, renderPdf }, userId, first, `lot4-mail-a-${runId}`);
  assert.equal(replay.sent, true);
  assert.equal(sent.length, 1);
  assert.equal(await usageCount(prisma, emailKey), 1);

  const second = await draftQuote("b");
  await deliverQuoteEmail({ prisma, mailer, renderPdf }, userId, second, `lot4-mail-b-${runId}`);
  assert.equal(await usageCount(prisma, emailKey), 2);

  // Troisième envoi du jour : refusé par la route, rien ne part, le devis
  // reste un brouillon non daté par la tentative.
  const third = await draftQuote("c");
  const refused = await inject({ method: "POST", url: `/api/devis/${third.id}/send`, headers: { "idempotency-key": `lot4-mail-c-${runId}` }, payload: {} });
  assert.equal(refused.statusCode, 429);
  assert.equal(refused.json().code, "EMAIL_DAILY_LIMIT");
  assert.match(refused.json().error, /limite de 2 e-mails par jour/);
  assert.equal(sent.length, 2);
  assert.equal((await prisma.devis.findUniqueOrThrow({ where: { id: third.id } })).status, "DRAFT");
  assert.equal(await prisma.emailMessage.count({ where: { devisId: third.id } }), 0);
  const counter = await prisma.usageCounter.findUniqueOrThrow({ where: { userId_kind_scope_period: { ...emailKey, scope: "" } } });
  assert.ok(counter.alertedAt, "the first refusal of the day is flagged once");
});

test("SEC-03 an address other than the client's is refused until it is confirmed", { skip: !enabled }, async (t) => {
  withConfig(t, "emailDailyLimit", 0);
  const sent: Mail[] = [];
  const mailer = { provider: "test", send: async (mail: Mail) => { sent.push(mail); return { id: "p" }; } };
  const renderPdf = async () => Buffer.from("%PDF-lot4");
  const quote = await draftQuote("to");
  await assert.rejects(
    deliverQuoteEmail({ prisma, mailer, renderPdf }, userId, quote, `lot4-to-a-${runId}`, { to: "quelquun@ailleurs.test" }),
    (error: any) => error.code === "RECIPIENT_NOT_CONFIRMED" && error.statusCode === 409,
  );
  assert.equal(sent.length, 0);
  const ok = await deliverQuoteEmail({ prisma, mailer, renderPdf }, userId, quote, `lot4-to-b-${runId}`, { to: "quelquun@ailleurs.test", confirmRecipient: true });
  assert.equal(ok.sent, true);
  assert.equal(sent[0].to, "quelquun@ailleurs.test");
});

// IA-02 : budget par compte pour Otarie et pour la recherche web.
test("IA-02 Otarie counts messages and estimated cost per account, then stops softly at the daily limit and at the monthly budget", { skip: !enabled }, async (t) => {
  withConfig(t, "aiChatDailyLimit", 2);
  withConfig(t, "aiChatMonthlyLimit", 100);
  withConfig(t, "aiChatMonthlyBudgetUsd", 1);
  withConfig(t, "aiChatModel", "claude-opus-5-5");
  let calls = 0;
  overrideOtarieModelTurn(async (_request, onText) => {
    calls += 1;
    onText("Bonjour.");
    return {
      id: "m", type: "message", role: "assistant", model: "m", content: [{ type: "text", text: "Bonjour." }], stop_reason: "end_turn", stop_sequence: null,
      // 100 000 jetons d'entrée et 10 000 de sortie : 0,40 $ + 0,20 $.
      usage: { input_tokens: 100_000, output_tokens: 10_000, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
    } as never;
  });
  t.after(() => overrideOtarieModelTurn(null));
  const now = new Date();

  const first = await inject({ method: "POST", url: "/api/ai/chat", payload: { message: "Bonjour Otarie" } });
  assert.equal(first.statusCode, 200);
  assert.match(first.body, /"done"/);
  const month = await prisma.usageCounter.findUniqueOrThrow({ where: { userId_kind_scope_period: { userId, kind: "ai_chat", scope: "", period: monthPeriod(now) } } });
  assert.equal(month.count, 1);
  assert.equal(Number(month.inputTokens), 100_000);
  assert.equal(Number(month.outputTokens), 10_000);
  assert.equal(Number(month.costMicros), 600_000);

  assert.equal((await inject({ method: "POST", url: "/api/ai/chat", payload: { message: "Encore" } })).statusCode, 200);
  // 1,20 $ dépensé pour un budget de 1 $ : le troisième message est refusé
  // par le budget, avant même le plafond du jour, sans appeler le modèle.
  const overBudget = await inject({ method: "POST", url: "/api/ai/chat", payload: { message: "Et encore" } });
  assert.equal(overBudget.statusCode, 429);
  assert.equal(overBudget.json().code, "AI_MONTHLY_BUDGET");
  assert.equal(calls, 2);

  // Sans budget, c'est le plafond du jour qui arrête, avec la date de reprise.
  config.aiChatMonthlyBudgetUsd = 0;
  const overDay = await inject({ method: "POST", url: "/api/ai/chat", payload: { message: "Toujours là ?" } });
  assert.equal(overDay.statusCode, 429);
  assert.equal(overDay.json().code, "AI_DAILY_LIMIT");
  assert.match(overDay.json().error, /limite de 2 messages par jour.*repart demain/);
  assert.equal(calls, 2);
  assert.equal(await usageCount(prisma, { userId, kind: "ai_chat", period: dayPeriod(now) }), 2);
  // Le mois n'a pas compté le message refusé par le jour.
  assert.equal(await usageCount(prisma, { userId, kind: "ai_chat", period: monthPeriod(now) }), 2);
  // Le reste de l'application répond toujours : le blocage ne touche qu'Otarie.
  // Les deux messages refusés n'ont pas laissé de conversation vide.
  const conversations = await inject({ method: "GET", url: "/api/ai/conversations" });
  assert.equal(conversations.statusCode, 200);
  assert.deepEqual(conversations.json().map((row: { title: string }) => row.title).sort(), ["Bonjour Otarie", "Encore"]);
});

test("IA-02 the paid web search stops at the account's daily limit while the free lookup goes on", { skip: !enabled }, async (t) => {
  withConfig(t, "webSearchDailyLimit", 1);
  withConfig(t, "siteLookupDailyLimit", 3);
  let searches = 0;
  overrideSiteSearch(async () => { searches += 1; return []; });
  // Aucun site ne répond : chaque recherche finit par interroger le moteur.
  overrideLogoHttp(async () => null);
  t.after(() => { overrideSiteSearch(null); overrideLogoHttp(null); });

  const suggest = (name: string) => inject({ method: "POST", url: "/api/clients/site-suggestion", payload: { name, country: "CH" } });
  assert.deepEqual((await suggest(`Introuvable Un ${runId.slice(0, 5)}`)).json(), { domain: null });
  assert.equal(searches, 1);
  assert.deepEqual((await suggest(`Introuvable Deux ${runId.slice(0, 5)}`)).json(), { domain: null });
  assert.equal(searches, 1, "the second search of the day is not sent to the engine");
  assert.deepEqual((await suggest(`Introuvable Trois ${runId.slice(0, 5)}`)).json(), { domain: null });
  const now = new Date();
  assert.equal(await usageCount(prisma, { userId, kind: "web_search", period: dayPeriod(now) }), 1);
  assert.equal(await usageCount(prisma, { userId, kind: "site_lookup", period: dayPeriod(now) }), 3);
  // Quatrième recherche du jour : plus aucune page n'est chargée.
  let pages = 0;
  overrideLogoHttp(async () => { pages += 1; return null; });
  assert.deepEqual((await suggest(`Introuvable Quatre ${runId.slice(0, 5)}`)).json(), { domain: null });
  assert.equal(pages, 0);
});

// --- Connexion MCP ---------------------------------------------------------

const MCP_SCOPES: McpContext["scopes"] = ["otabill:read", "otabill:propose", "otabill:write", "otabill:act"];
const mcpMails: Mail[] = [];
const mcpCtx = (over: Partial<McpContext> = {}): McpContext => ({
  prisma, userId, scopes: MCP_SCOPES, clientName: "Assistant de test", frontendUrl: "https://otabill.test", serverVersion: "1", grantId: `lot4-grant-a-${runId}`, appsUi: true,
  mailer: { provider: "test", send: async (mail) => { mcpMails.push(mail); return { id: `m-${randomUUID()}` }; } },
  renderQuotePdf: async () => Buffer.from("%PDF-quote"),
  renderInvoicePdf: async () => Buffer.from("%PDF-invoice"),
  ...over,
});
const mcp = async (name: string, args: unknown, over?: Partial<McpContext>) =>
  ((await handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, mcpCtx(over))) as any).result;
const mcpText = (result: any) => result.content[0].text as string;

// IA-03 : le plafond d'écritures d'une connexion vit en base.
test("IA-03 the MCP write cap is a database counter per connection: it survives a restart and leaves other connections alone", { skip: !enabled }, async (t) => {
  withConfig(t, "mcpWriteDailyLimit", 3);
  const grantA = `lot4-cap-a-${runId}`;
  const grantB = `lot4-cap-b-${runId}`;
  const create = (grantId: string, label: string) => mcp("create_client", { name: `Plafond ${label} ${runId.slice(0, 6)}` }, { grantId });
  const now = new Date();
  const short = { userId, kind: "mcp_write" as const, scope: grantA, period: shortPeriod(now, MCP_WRITE_LIMIT.windowMs) };
  const day = { userId, kind: "mcp_write" as const, scope: grantA, period: dayPeriod(now) };

  assert.notEqual((await create(grantA, "un")).isError, true);
  assert.notEqual((await create(grantA, "deux")).isError, true);
  assert.equal(await usageCount(prisma, day), 2);

  // « Redémarrage » : plus aucun état en mémoire, seule la ligne en base
  // compte. Portée à la limite de la fenêtre courte, elle refuse la suite.
  await prisma.usageCounter.updateMany({ where: short, data: { count: MCP_WRITE_LIMIT.max } });
  const burst = await create(grantA, "trois");
  assert.equal(burst.isError, true);
  assert.match(mcpText(burst), /Plafond atteint : 30 écritures en 10 minutes/);
  assert.equal(await prisma.client.count({ where: { userId, name: { startsWith: "Plafond trois" } } }), 0);
  // Une autre connexion du même compte garde son propre décompte.
  assert.notEqual((await create(grantB, "autre")).isError, true);

  // Fenêtre courte libérée : c'est le plafond du jour (3 ici) qui arrête.
  await prisma.usageCounter.updateMany({ where: short, data: { count: 0 } });
  assert.notEqual((await create(grantA, "trois")).isError, true);
  const overDay = await create(grantA, "quatre");
  assert.equal(overDay.isError, true);
  assert.match(mcpText(overDay), /Plafond atteint : 3 écritures par jour.*repart demain/);
  assert.equal(await usageCount(prisma, day), 3);
  // L'unité prise sur la fenêtre courte a été rendue.
  assert.equal(await usageCount(prisma, short), 1);
  assert.equal(await prisma.client.count({ where: { userId, name: { startsWith: "Plafond quatre" } } }), 0);
});

// IA-01 : la barrière « vue seulement » repose sur l'hôte ; le serveur ajoute
// les siennes.
test("IA-01 a client created by an assistant gets no e-mail from the preview until the user confirms the card in OtaBill, and each confirmed issue or send notifies the account owner", { skip: !enabled }, async (t) => {
  withConfig(t, "mcpActDailyLimit", 3);
  mcpMails.length = 0;
  const ownerMail = `audit-lot4-${runId}@example.test`;
  const toOwner = () => mcpMails.filter((mail) => mail.to === ownerMail);
  const toOthers = () => mcpMails.filter((mail) => mail.to !== ownerMail);

  const created = await mcp("create_client", {
    name: `Société écran ${runId.slice(0, 6)}`, email: "boite@ailleurs.test",
    addressLine1: "Rue Ailleurs 9", postalCode: "1200", city: "Genève", country: "Suisse",
  });
  assert.notEqual(created.isError, true, mcpText(created));
  assert.match(mcpText(created), /doit vérifier cette fiche/);
  const client = await prisma.client.findFirstOrThrow({ where: { userId, email: "boite@ailleurs.test" } });
  assert.ok(client.assistantCreatedAt);
  assert.equal(client.assistantReviewedAt, null);
  assert.equal(client.assistantName, "Assistant de test");

  const invoice = await mcp("create_invoice", { clientId: client.id, title: "Prestation", lines: [{ label: "Prestation", quantity: 1, unitPrice: 900 }] });
  assert.equal(invoice._meta.otabill.review, true);
  assert.equal(invoice._meta.otabill.clientUrl, `https://otabill.test/clients/${client.id}`);
  const { id } = invoice.structuredContent;

  // Émettre reste possible, et le titulaire l'apprend dans sa boîte.
  const issued = await mcp("confirm_document", { type: "invoice", id, version: invoice.structuredContent.version, action: "issue", ticket: invoice._meta.otabill.ticket });
  assert.notEqual(issued.isError, true, mcpText(issued));
  assert.equal(toOwner().length, 1);
  assert.match(toOwner()[0].subject, /^Facture F-\S+ émise depuis Assistant de test$/);
  assert.match(toOwner()[0].text, /Applications connectées/);
  assert.match(toOwner()[0].text, new RegExp(`https://otabill\\.test/factures/${id}`));

  // Envoyer est refusé : la fiche n'a pas été vérifiée par l'utilisateur.
  const sendArgs = (from: any) => ({ type: "invoice", id, version: from.structuredContent.version, action: "send", ticket: from._meta.otabill.ticket });
  const refused = await mcp("confirm_document", sendArgs(issued));
  assert.equal(refused.isError, true);
  assert.match(mcpText(refused), /pas encore été vérifiée/);
  assert.equal(toOthers().length, 0);
  assert.equal((await prisma.facture.findUniqueOrThrow({ where: { id } })).status, "ISSUED");
  assert.equal(await prisma.emailMessage.count({ where: { factureId: id } }), 0);

  // Seule une session OtaBill lève la garde : l'utilisateur confirme la fiche.
  const review = await inject({ method: "POST", url: `/api/clients/${client.id}/review` });
  assert.equal(review.statusCode, 200);
  assert.ok(review.json().assistantReviewedAt);
  const reloaded = await mcp("get_document", { type: "invoice", id });
  assert.equal(reloaded._meta.otabill.review, undefined);
  const delivered = await mcp("confirm_document", sendArgs(reloaded));
  assert.notEqual(delivered.isError, true, mcpText(delivered));
  assert.deepEqual(toOthers().map((mail) => mail.to), ["boite@ailleurs.test"]);
  assert.equal(toOwner().length, 2);
  assert.match(toOwner()[1].subject, /^Facture F-\S+ envoyée depuis Assistant de test$/);
  assert.match(toOwner()[1].text, /b•••@ailleurs\.test/);

  // Trois gestes confirmés aujourd'hui (plafond du test) : le suivant est
  // refusé avant même la lecture du ticket.
  const capped = await mcp("confirm_document", sendArgs(reloaded));
  assert.equal(capped.isError, true);
  assert.match(mcpText(capped), /Plafond atteint : 3 émissions et envois par jour/);

  // Corriger la fiche dans OtaBill vaut vérification.
  await mcp("create_client", { name: `À corriger ${runId.slice(0, 6)}`, email: "faute@ailleurs.test" });
  const second = await prisma.client.findFirstOrThrow({ where: { userId, email: "faute@ailleurs.test" } });
  const edited = await inject({ method: "PUT", url: `/api/clients/${second.id}`, payload: { name: second.name, email: "bonne@ailleurs.test" } });
  assert.equal(edited.statusCode, 200);
  assert.ok((await prisma.client.findUniqueOrThrow({ where: { id: second.id } })).assistantReviewedAt);
  // Une fiche créée dans OtaBill n'est jamais marquée.
  assert.equal((await prisma.client.findUniqueOrThrow({ where: { id: clientId } })).assistantCreatedAt, null);
});

// --- Confidentialité ------------------------------------------------------

// SEC-04 : le nom d'une personne privée ne sort pas d'OtaBill.
test("SEC-04 an individual client is never looked up on the web: no page loaded, no search sent, no counter moved", { skip: !enabled }, async (t) => {
  withConfig(t, "webSearchDailyLimit", 50);
  withConfig(t, "siteLookupDailyLimit", 50);
  let pages = 0, searches = 0;
  overrideLogoHttp(async () => { pages += 1; return null; });
  overrideSiteSearch(async () => { searches += 1; return []; });
  t.after(() => { overrideSiteSearch(null); overrideLogoHttp(null); });
  const now = new Date();
  const lookups = () => usageCount(prisma, { userId, kind: "site_lookup", period: dayPeriod(now) });
  const paid = () => usageCount(prisma, { userId, kind: "web_search", period: dayPeriod(now) });
  const [lookupsBefore, paidBefore] = [await lookups(), await paid()];

  const name = `Camille Particulier ${runId.slice(0, 6)}`;
  const created = await inject({ method: "POST", url: "/api/clients", payload: { name, email: "camille@boite-perso.test", isIndividual: true } });
  assert.equal(created.statusCode, 201, created.body);
  assert.equal(created.json().isIndividual, true);
  const id = created.json().id as string;

  // La recherche d'office du logo et celle du menu passent par cette route.
  const fetched = await inject({ method: "POST", url: `/api/clients/${id}/logo/fetch` });
  assert.equal(fetched.statusCode, 200);
  assert.equal(fetched.json().logoSource, null, "nothing is searched, so nothing is noted either");
  // La proposition de site pendant la saisie.
  const suggestion = await inject({ method: "POST", url: "/api/clients/site-suggestion", payload: { name, country: "CH", isIndividual: true } });
  assert.deepEqual(suggestion.json(), { domain: null });
  assert.deepEqual([pages, searches], [0, 0]);
  assert.deepEqual([await lookups(), await paid()], [lookupsBefore, paidBefore]);

  // Une modification partielle de la fiche ne retire pas la marque.
  const renamed = await inject({ method: "PUT", url: `/api/clients/${id}`, payload: { name: `${name} bis` } });
  assert.equal(renamed.statusCode, 200);
  assert.equal(renamed.json().isIndividual, true);
  assert.equal((await inject({ method: "POST", url: `/api/clients/${id}/logo/fetch` })).json().logoSource, null);
  assert.deepEqual([pages, searches], [0, 0]);

  // Une entreprise, elle, est toujours cherchée : la garde ne coupe que les
  // personnes privées.
  const company = await inject({ method: "POST", url: "/api/clients", payload: { name: `Atelier Introuvable ${runId.slice(0, 6)}` } });
  assert.equal(company.json().isIndividual, false);
  await inject({ method: "POST", url: `/api/clients/${company.json().id}/logo/fetch` });
  assert.ok(pages > 0);
  assert.equal(searches, 1);

  // Un assistant connecté peut marquer la fiche qu'il crée.
  const viaMcp = await mcp("create_client", { name: `Dominique Privé ${runId.slice(0, 6)}`, individual: true }, { grantId: `lot4-priv-${runId}` });
  assert.notEqual(viaMcp.isError, true, mcpText(viaMcp));
  assert.equal((await prisma.client.findFirstOrThrow({ where: { userId, name: { startsWith: "Dominique Privé" } } })).isIndividual, true);
});

// SEC-04 : DeepSeek est réservé aux essais.
test("SEC-04 in production DeepSeek stays off until it is explicitly accepted: Otarie answers as not configured and no request leaves", { skip: !enabled }, async (t) => {
  overrideOtarieModelTurn(null);
  withConfig(t, "aiChatProvider", "deepseek");
  withConfig(t, "deepseekApiKey", "sk-test-not-a-real-key");
  // Adresse fermée : un appel qui partirait malgré tout échouerait aussitôt.
  withConfig(t, "deepseekBaseUrl", "http://127.0.0.1:9");
  withConfig(t, "deepseekAllowed", false);
  withConfig(t, "aiChatDailyLimit", 0);
  withConfig(t, "aiChatMonthlyLimit", 0);
  withConfig(t, "aiChatMonthlyBudgetUsd", 0);

  const status = await inject({ method: "GET", url: "/api/ai/chat/status" });
  // `brief` : le brief de secours (Ollama) reste proposé tant que
  // OLLAMA_ENABLED n'est pas à 0 (lot 5).
  assert.deepEqual(status.json(), { enabled: false, brief: true });
  const conversationsBefore = await prisma.aiConversation.count({ where: { userId } });
  const refused = await inject({ method: "POST", url: "/api/ai/chat", payload: { message: "Combien m'a rapporté Client lot 4 ?" } });
  assert.equal(refused.statusCode, 503);
  assert.match(refused.json().error, /pas encore activée/);
  assert.equal(await prisma.aiConversation.count({ where: { userId } }), conversationsBefore);

  // Accord donné (AI_CHAT_DEEPSEEK_PRODUCTION=1) : le fournisseur est servi.
  config.deepseekAllowed = true;
  assert.deepEqual((await inject({ method: "GET", url: "/api/ai/chat/status" })).json(), { enabled: true, brief: true });
});

// IA-07 : une conversation supprimée est effacée pour de bon après le délai
// annoncé à l'utilisateur.
test("IA-07 a deleted conversation is purged with its messages after 30 days, a recent deletion and a live conversation stay", { skip: !enabled }, async () => {
  assert.equal(AI_CONVERSATION_PURGE_DAYS, 30);
  const now = new Date();
  const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const conversation = (title: string, deletedAt: Date | null) => prisma.aiConversation.create({
    data: { userId, title, deletedAt, messages: { create: [
      { seq: 0, role: "user", content: [{ type: "text", text: "Chiffre confidentiel" }] },
      { seq: 1, role: "assistant", content: [{ type: "text", text: "Réponse" }] },
    ] } },
  });
  const old = await conversation(`Purge ancienne ${runId}`, daysAgo(31));
  const recent = await conversation(`Purge récente ${runId}`, daysAgo(29));
  const live = await conversation(`Purge vivante ${runId}`, null);
  const stale = await prisma.usageCounter.create({ data: { userId, kind: "mcp_write", scope: `purge-${runId}`, period: "w:1", count: 1 } });
  await prisma.$executeRaw`UPDATE "UsageCounter" SET "updatedAt" = ${daysAgo(3)} WHERE "id" = ${stale.id}`;
  const dayCounter = await prisma.usageCounter.create({ data: { userId, kind: "mcp_write", scope: `purge-${runId}`, period: "d:2026-01-01", count: 1 } });
  await prisma.$executeRaw`UPDATE "UsageCounter" SET "updatedAt" = ${daysAgo(3)} WHERE "id" = ${dayCounter.id}`;

  // Supprimée par l'utilisateur aujourd'hui : masquée tout de suite, gardée.
  const removed = await inject({ method: "DELETE", url: `/api/ai/conversations/${live.id}` });
  assert.ok(removed.statusCode < 300, removed.body);
  const listed = await inject({ method: "GET", url: "/api/ai/conversations" });
  assert.equal(listed.json().some((row: { id: string }) => row.id === live.id), false);

  const report = await runMaintenance(prisma, now);
  assert.ok(report.conversations >= 1);
  assert.equal(await prisma.aiConversation.count({ where: { id: old.id } }), 0);
  assert.equal(await prisma.aiMessage.count({ where: { conversationId: old.id } }), 0);
  assert.equal(await prisma.aiMessage.count({ where: { conversationId: recent.id } }), 2);
  assert.equal(await prisma.aiMessage.count({ where: { conversationId: live.id } }), 2);
  // Les compteurs à fenêtre courte périmés partent aussi, pas ceux du jour.
  assert.equal(await prisma.usageCounter.count({ where: { id: stale.id } }), 0);
  assert.equal(await prisma.usageCounter.count({ where: { id: dayCounter.id } }), 1);

  // Le délai passé, la suppression d'aujourd'hui est purgée à son tour (les
  // dates sont reculées plutôt que l'horloge avancée : la base est partagée
  // avec les autres suites). Rejouer le ménage ne casse rien.
  await prisma.aiConversation.updateMany({ where: { id: { in: [recent.id, live.id] } }, data: { deletedAt: daysAgo(31) } });
  assert.equal((await runMaintenance(prisma, now)).conversations, 2);
  assert.equal(await prisma.aiConversation.count({ where: { id: { in: [recent.id, live.id] } } }), 0);
  assert.equal(await prisma.aiMessage.count({ where: { conversationId: { in: [recent.id, live.id] } } }), 0);
  assert.equal((await runMaintenance(prisma, now)).conversations, 0);
});
