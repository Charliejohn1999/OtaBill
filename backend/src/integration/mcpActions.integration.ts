import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import { MailerError, type Mail } from "../services/mailer.js";
import { handleMcpMessage, type McpContext } from "../services/mcp/server.js";
import { deleteIntegrationTenants } from "./testCleanup.js";

// Aperçu modifiable et gestes confirmés (docs/mcp.md), sur PostgreSQL réel :
// les outils réservés à la vue n'agissent qu'avec l'aperçu déclaré, la bonne
// autorisation et un ticket lié au document, à sa version et à la connexion.

const enabled = process.env.RUN_DB_INTEGRATION === "1";
const integration = enabled ? test : test.skip;
const prisma = new PrismaClient();
const runId = randomUUID().slice(0, 8);
const sent: Mail[] = [];
let renders = 0;
let userA = "";
let userB = "";
let clientA = "";
let clientNoEmail = "";
let invoiceB = "";

const ALL: McpContext["scopes"] = ["otabill:read", "otabill:propose", "otabill:write", "otabill:act"];
const ctx = (over: Partial<McpContext> = {}): McpContext => ({
  prisma, userId: userA, scopes: ALL, clientName: "Test", frontendUrl: "https://otabill.test", serverVersion: "1", grantId: "grant-a", appsUi: true,
  mailer: { provider: "test", send: async (mail) => { sent.push(mail); return { id: `m-${randomUUID()}` }; } },
  renderQuotePdf: async () => { renders += 1; return Buffer.from("%PDF-quote"); },
  renderInvoicePdf: async () => { renders += 1; return Buffer.from("%PDF-invoice"); },
  ...over,
});
const call = async (name: string, args: unknown, over?: Partial<McpContext>) =>
  ((await handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, ctx(over))) as any).result;
const textOf = (result: any) => result.content[0].text as string;
// Les plafonds d'écriture vivent en base, par connexion : chaque test repart de zéro.
const resetMcpWriteLimit = () => prisma.usageCounter.deleteMany({ where: { userId: { in: [userA, userB] } } });
// E-mails partis vers le client, et avis au titulaire du compte (IA-01).
const toClient = () => sent.filter((mail) => mail.to === "alpha@integration.test");
const notices = () => sent.filter((mail) => mail.to.startsWith("mcp-act-"));
const line = (label: string, unitPrice: number, quantity = 1) => ({ label, quantity, unitPrice });

before(async () => {
  if (!enabled) return;
  const users = await Promise.all(["a", "b"].map((suffix) => prisma.user.create({
    data: {
      email: `mcp-act-${runId}-${suffix}@integration.test`, passwordHash: "integration", name: `Tenant ${suffix}`, initials: "TT", emailVerified: true,
      company: `Tenant ${suffix} SA`, address: "Rue du Test 1", postalCode: "1000", city: "Lausanne", country: "Suisse", iban: "CH9300762011623852957",
      countryCode: "CH", defaultCurrency: "CHF",
    },
  })));
  [userA, userB] = users.map((user) => user.id);
  clientA = (await prisma.client.create({ data: { userId: userA, name: `Alpha ${runId}`, email: "alpha@integration.test", addressLine1: "Rue A 1", postalCode: "1000", city: "Lausanne", country: "Suisse" } })).id;
  clientNoEmail = (await prisma.client.create({ data: { userId: userA, name: `Sans email ${runId}` } })).id;
  const clientB = await prisma.client.create({ data: { userId: userB, name: `Secret ${runId}`, email: "secret@integration.test" } });
  invoiceB = (await prisma.facture.create({
    data: { userId: userB, clientId: clientB.id, status: "DRAFT", amountCts: 1000, currency: "CHF", lines: { create: [{ label: "Secret", quantityMilli: 1000, unitPriceCts: 1000, unit: "flat" }] } },
  })).id;
});

after(async () => {
  if (enabled) await deleteIntegrationTenants(prisma, [userA, userB].filter(Boolean));
  await prisma.$disconnect();
});

integration("the preview only gets edit and confirm powers when declared, authorised and ticketed", async () => {
  await resetMcpWriteLimit();
  const plain = await call("create_invoice", { clientId: clientA, lines: [line("Audit", 500)] }, { appsUi: false });
  assert.equal(plain._meta, undefined, "sans aperçu déclaré, aucun pouvoir n'est remis");
  const hidden = await call("update_draft", { type: "invoice", id: plain.structuredContent.id, version: 0, lines: [line("Audit", 1)] }, { appsUi: false });
  assert.equal(hidden.isError, true);

  const readOnly = await call("get_document", { type: "invoice", id: plain.structuredContent.id }, { scopes: ["otabill:read"] });
  assert.equal(readOnly._meta, undefined);
  const editOnly = await call("get_document", { type: "invoice", id: plain.structuredContent.id }, { scopes: ["otabill:read", "otabill:write"] });
  assert.deepEqual(editOnly._meta.otabill, { canEdit: true, actions: [], recipient: null });
  const full = await call("get_document", { type: "invoice", id: plain.structuredContent.id });
  assert.equal(full._meta.otabill.canEdit, true);
  assert.deepEqual(full._meta.otabill.actions, ["issue"]);
  assert.equal(full._meta.otabill.recipient, "a•••@integration.test");
  assert.doesNotMatch(JSON.stringify([full.content, full.structuredContent]), /integration\.test|ticket/, "ni adresse ni ticket dans ce que lit l'assistant");
});

integration("a draft is corrected from the preview with compare-and-swap, never another tenant's or an issued one", async () => {
  await resetMcpWriteLimit();
  const created = await call("create_quote", { clientId: clientA, title: "Site", lines: [line("Maquette", 800, 2)] });
  const { id, version } = created.structuredContent;
  const updated = await call("update_draft", { type: "quote", id, version, title: "Site vitrine", lines: [line("Maquette", 900, 2), { label: "Mise en ligne", description: "Nom de domaine", quantity: 1, unitPrice: 300, unit: "flat" }] });
  assert.notEqual(updated.isError, true, textOf(updated));
  assert.equal(updated.structuredContent.total, 2100);
  assert.equal(updated.structuredContent.title, "Site vitrine");
  assert.equal(updated.structuredContent.version, version + 1);
  const stored = await prisma.devis.findUniqueOrThrow({ where: { id }, include: { lines: true } });
  assert.equal(stored.status, "DRAFT");
  assert.equal(stored.amountCts, 210000);
  assert.equal(stored.lines.length, 2);

  const stale = await call("update_draft", { type: "quote", id, version, lines: [line("Écrasement", 1)] });
  assert.equal(stale.isError, true);
  assert.match(textOf(stale), /modifié ailleurs/);
  const foreign = await call("update_draft", { type: "invoice", id: invoiceB, version: 0, lines: [line("Intrusion", 1)] });
  assert.equal(foreign.isError, true);
  assert.equal((await prisma.facture.findUniqueOrThrow({ where: { id: invoiceB } })).amountCts, 1000);
  const zero = await call("update_draft", { type: "quote", id, version: version + 1, lines: [line("Offert", 0)] });
  assert.equal(zero.isError, true);
  assert.equal((await prisma.devis.findUniqueOrThrow({ where: { id } })).amountCts, 210000);
});

integration("issuing and sending need the user's ticket for that exact document, version and connection", async () => {
  await resetMcpWriteLimit();
  sent.length = 0;
  const created = await call("create_invoice", { clientId: clientA, title: "Audit", lines: [line("Audit", 1200)] });
  const { id, version } = created.structuredContent;
  const ticket = created._meta.otabill.ticket as string;
  const confirm = (over: Record<string, unknown> = {}, ctxOver?: Partial<McpContext>) =>
    call("confirm_document", { type: "invoice", id, version, action: "issue", ticket, ...over }, ctxOver);
  const stillDraft = async () => assert.equal((await prisma.facture.findUniqueOrThrow({ where: { id } })).status, "DRAFT");

  // Ticket absent du contexte de l'assistant : tout essai sans lui échoue.
  for (const attempt of [
    confirm({ ticket: "1.aaaaaaaaaaaaaaaaaaaa" }),
    confirm({ ticket: `${ticket.split(".")[0]}.${"A".repeat(43)}` }),
    confirm({}, { grantId: "grant-other" }),
    confirm({}, { scopes: ["otabill:read", "otabill:write"] }),
    confirm({}, { appsUi: false }),
    confirm({}, { now: new Date(Date.now() + 31 * 60_000) }),
    confirm({ id: invoiceB }),
  ]) {
    assert.equal((await attempt).isError, true);
  }
  await stillDraft();

  // Le brouillon change : le ticket de l'ancienne version ne vaut plus rien.
  const edited = await call("update_draft", { type: "invoice", id, version, lines: [line("Audit", 1500)] });
  assert.equal((await confirm()).isError, true);
  await stillDraft();
  assert.equal(renders, 0);

  const fresh = edited._meta.otabill.ticket as string;
  const issued = await confirm({ version: edited.structuredContent.version, ticket: fresh });
  assert.notEqual(issued.isError, true, textOf(issued));
  assert.equal(issued.structuredContent.draft, false);
  assert.deepEqual(issued._meta.otabill.actions, ["send"]);
  assert.equal(issued._meta.otabill.canEdit, false);
  const stored = await prisma.facture.findUniqueOrThrow({ where: { id } });
  assert.ok(stored.issuedAt);
  assert.equal(stored.amountCts, 150000);
  assert.equal(await prisma.factureArtifact.count({ where: { factureId: id } }), 1);
  assert.equal(toClient().length, 0, "émettre n'envoie rien au client");
  // Le titulaire du compte, lui, est prévenu de l'émission (IA-01).
  assert.equal(notices().length, 1);
  assert.match(notices()[0].subject, /^Facture F-\S+ émise depuis Test$/);
  assert.equal((await call("update_draft", { type: "invoice", id, version: issued.structuredContent.version, lines: [line("Après coup", 1)] })).isError, true);

  const send = () => call("confirm_document", { type: "invoice", id, version: issued.structuredContent.version, action: "send", ticket: issued._meta.otabill.ticket });
  const delivered = await send();
  assert.notEqual(delivered.isError, true, textOf(delivered));
  assert.equal(toClient().length, 1);
  assert.equal((await prisma.facture.findUniqueOrThrow({ where: { id } })).status, "SENT");
  assert.deepEqual(delivered._meta?.otabill?.actions ?? [], []);
  assert.equal(notices().length, 2);
  assert.match(notices()[1].subject, /^Facture F-\S+ envoyée depuis Test$/);
  assert.match(notices()[1].text, /a•••@integration\.test/);
  assert.doesNotMatch(notices()[1].text, /alpha@integration\.test/);
  // Double clic ou rejeu : aucun second email, aucun second avis.
  assert.equal((await send()).isError, true);
  assert.equal(toClient().length, 1);
  assert.equal(notices().length, 2);
  assert.doesNotMatch(textOf(delivered), /integration\.test/);
});

integration("a quote is sent from the preview only to a client with an email, and a failure keeps it a draft", async () => {
  await resetMcpWriteLimit();
  sent.length = 0;
  const orphan = await call("create_quote", { clientId: clientNoEmail, title: "Sans adresse", lines: [line("Conseil", 400)] });
  assert.equal(orphan._meta.otabill.recipient, null);
  const refused = await call("confirm_document", { type: "quote", id: orphan.structuredContent.id, version: orphan.structuredContent.version, action: "send", ticket: orphan._meta.otabill.ticket });
  assert.equal(refused.isError, true);
  assert.match(textOf(refused), /adresse email/);
  assert.equal(sent.length, 0);

  const quote = await call("create_quote", { clientId: clientA, title: "Conseil", lines: [line("Conseil", 400)] });
  const args = { type: "quote", id: quote.structuredContent.id, version: quote.structuredContent.version, action: "send", ticket: quote._meta.otabill.ticket };
  assert.equal((await call("confirm_document", { ...args, action: "issue" })).isError, true, "un devis ne s'émet pas");
  const down = await call("confirm_document", args, { mailer: { provider: "test", send: async () => { throw new MailerError("domaine non vérifié"); } } });
  assert.equal(down.isError, true);
  assert.match(textOf(down), /reste en brouillon/);
  assert.equal((await prisma.devis.findUniqueOrThrow({ where: { id: args.id } })).status, "DRAFT");

  assert.equal(notices().length, 0, "un envoi en échec ne donne pas d'avis");
  const ok = await call("confirm_document", args);
  assert.notEqual(ok.isError, true, textOf(ok));
  assert.equal(toClient().length, 1);
  assert.equal(toClient()[0].attachments?.length, 1);
  assert.equal(notices().length, 1);
  assert.equal((await prisma.devis.findUniqueOrThrow({ where: { id: args.id } })).status, "SENT");
  assert.equal(ok._meta, undefined, "plus rien à confirmer une fois envoyé");

  // Résultat inconnu chez le fournisseur : on ne rejoue pas, pour ne pas doubler.
  const doubt = await call("create_quote", { clientId: clientA, title: "Doute", lines: [line("Conseil", 100)] });
  const doubtArgs = { type: "quote", id: doubt.structuredContent.id, version: doubt.structuredContent.version, action: "send", ticket: doubt._meta.otabill.ticket };
  const lost = await call("confirm_document", doubtArgs, { mailer: { provider: "test", send: async () => { throw new Error("timeout"); } } });
  assert.match(textOf(lost), /Vérifie dans OtaBill/);
  assert.equal((await call("confirm_document", doubtArgs)).isError, true);
  assert.equal(toClient().length, 1);
});
