import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { UnauthorizedError, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import { deleteIntegrationTenants } from "./testCleanup.js";

// Connexion MCP de bout en bout, sur PostgreSQL réel et un vrai port HTTP,
// avec le client officiel @modelcontextprotocol/sdk : découverte, inscription
// dynamique, PKCE, consentement par session, outils, isolation entre tenants,
// rotation et révocation.

const enabled = process.env.RUN_DB_INTEGRATION === "1";
const integration = enabled ? test : test.skip;
const prisma = new PrismaClient();
const runId = randomUUID().slice(0, 8);
const sessionA = randomBytes(32).toString("base64url");
const port = 20000 + Math.floor(Math.random() * 20000);
const baseUrl = `http://127.0.0.1:${port}`;
const REDIRECT = "http://127.0.0.1:53682/callback";
let app: FastifyInstance | null = null;
let userA = "";
let userB = "";
let invoiceB = "";
let clientAId = "";
let clientBId = "";
let acceptedQuoteB = "";
let clientIdsCreated: string[] = [];

before(async () => {
  if (!enabled) return;
  // L'émetteur OAuth est l'URL publique : elle doit être connue avant le
  // chargement de la configuration, d'où l'import dynamique de l'application
  // et l'absence d'import statique d'un module qui lit la configuration.
  process.env.FRONTEND_URL = baseUrl;
  process.env.MCP_ENABLED = "true";
  const { buildApp } = await import("../app.js");

  const users = await Promise.all(["a", "b"].map((suffix) => prisma.user.create({
    data: {
      email: `mcp-${runId}-${suffix}@integration.test`,
      passwordHash: "integration",
      name: `Tenant ${suffix.toUpperCase()}`,
      initials: `T${suffix.toUpperCase()}`,
      emailVerified: true,
      company: `Tenant ${suffix.toUpperCase()} SA`,
      countryCode: "CH",
      defaultCurrency: "CHF",
    },
  })));
  [userA, userB] = users.map((user) => user.id);
  const [clientA, clientB] = await Promise.all([
    prisma.client.create({ data: { userId: userA, name: `Atelier Alpha ${runId}`, email: "alpha@integration.test" } }),
    prisma.client.create({ data: { userId: userB, name: `Bureau Secret ${runId}`, email: "secret@integration.test" } }),
  ]);
  // Une facture naît en brouillon, sans numéro : il arrive avec l'émission,
  // et ses lignes sont inaltérables une fois émise.
  const issue = async (userId: string, clientId: string, number: string, amountCts: number, label: string, dueDate?: Date) => {
    const draft = await prisma.facture.create({
      data: { userId, clientId, status: "DRAFT", amountCts, currency: "CHF", lines: { create: [{ label, quantityMilli: 1000, unitPriceCts: amountCts, unit: "flat" }] } },
    });
    await prisma.facture.update({ where: { id: draft.id }, data: { status: "SENT", number, issuedAt: new Date(), ...(dueDate ? { dueDate } : {}) } });
    return draft.id;
  };
  clientAId = clientA.id;
  clientBId = clientB.id;
  // Les lignes ne s'écrivent que sur un brouillon (garde-fou en base).
  acceptedQuoteB = (await prisma.devis.create({
    data: { userId: userB, clientId: clientB.id, number: `D-2042-${runId}`, status: "DRAFT", amountCts: 500000, currency: "CHF", lines: { create: [{ label: "Offre confidentielle", quantityMilli: 1000, unitPriceCts: 500000, unit: "flat" }] } },
  })).id;
  await prisma.devis.update({ where: { id: acceptedQuoteB }, data: { status: "ACCEPTED" } });
  await issue(userA, clientA.id, `F-2041-${runId}`, 120000, "Audit Alpha", new Date(Date.now() - 5 * 86_400_000));
  invoiceB = await issue(userB, clientB.id, `F-2042-${runId}`, 990000, "Mission confidentielle");
  await prisma.session.create({ data: { userId: userA, tokenHash: createHash("sha256").update(sessionA).digest("hex"), expiresAt: new Date(Date.now() + 3_600_000) } });

  app = buildApp();
  await app.listen({ port, host: "127.0.0.1" });
});

after(async () => {
  if (app) await app.close();
  if (enabled) {
    await prisma.oAuthClient.deleteMany({ where: { clientId: { in: clientIdsCreated } } });
    await deleteIntegrationTenants(prisma, [userA, userB].filter(Boolean));
  }
  await prisma.$disconnect();
});

const cookie = () => ({ cookie: `otabill_session=${sessionA}` });

// Ce que fait la page de consentement : lire la demande, puis l'approuver.
async function consent(authorizationUrl: URL, approve = true, scopes?: string[]) {
  const params = Object.fromEntries(authorizationUrl.searchParams);
  const shown = await fetch(`${baseUrl}/api/oauth/authorize?${authorizationUrl.searchParams}`, { headers: cookie() });
  assert.equal(shown.status, 200);
  const screen = await shown.json() as { outcome: string; client?: { name: string }; redirectTarget?: string };
  assert.equal(screen.outcome, "ok", JSON.stringify(screen));
  const decided = await fetch(`${baseUrl}/api/oauth/authorize`, {
    method: "POST",
    headers: { ...cookie(), "content-type": "application/json" },
    body: JSON.stringify({ approve, params, ...(scopes ? { scopes } : {}) }),
  });
  assert.equal(decided.status, 200);
  const { redirectTo } = await decided.json() as { redirectTo: string };
  return { screen, redirect: new URL(redirectTo) };
}

function provider() {
  const store: { client?: any; tokens?: any; verifier?: string; authorizationUrl?: URL } = {};
  const oauth: OAuthClientProvider = {
    get redirectUrl() { return REDIRECT; },
    get clientMetadata() {
      return { client_name: "Client de test MCP", redirect_uris: [REDIRECT], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" };
    },
    clientInformation: () => store.client,
    saveClientInformation: (info) => { store.client = info; clientIdsCreated.push(info.client_id); },
    tokens: () => store.tokens,
    saveTokens: (tokens) => { store.tokens = tokens; },
    redirectToAuthorization: (url) => { store.authorizationUrl = url; },
    saveCodeVerifier: (verifier) => { store.verifier = verifier; },
    codeVerifier: () => store.verifier!,
  };
  return { oauth, store };
}

async function connect(scopes?: string[], capabilities: Record<string, unknown> = {}) {
  const { oauth, store } = provider();
  const first = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), { authProvider: oauth });
  const probe = new Client({ name: "otabill-integration", version: "1.0.0" });
  await assert.rejects(probe.connect(first), UnauthorizedError);
  assert.ok(store.authorizationUrl, "le client doit avoir été envoyé vers l'écran de consentement");
  assert.equal(store.authorizationUrl.origin + store.authorizationUrl.pathname, `${baseUrl}/oauth/authorize`);
  const { screen, redirect } = await consent(store.authorizationUrl, true, scopes);
  assert.equal(redirect.searchParams.get("iss"), baseUrl);
  await first.finishAuth(redirect.searchParams.get("code")!);

  const client = new Client({ name: "otabill-integration", version: "1.0.0" }, { capabilities: capabilities as any });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), { authProvider: oauth }));
  return { client, store, screen };
}

const textOf = (result: any) => (result.content as Array<{ type: string; text: string }>).map((item) => item.text).join("\n");

async function rawMcp(token: string | null, body: unknown = { jsonrpc: "2.0", id: 1, method: "tools/list" }) {
  return fetch(`${baseUrl}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
}

async function tokenRequest(fields: Record<string, string>) {
  const response = await fetch(`${baseUrl}/api/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(fields) });
  return { status: response.status, body: await response.json() as any, headers: response.headers };
}

// Une autorisation complète (consentement, échange du code) pour un client
// posé directement en base : l'inscription dynamique est limitée à dix par
// minute et les autres scénarios l'utilisent déjà.
async function grantFor(clientId: string, redirectUri = REDIRECT) {
  const verifier = randomBytes(40).toString("base64url");
  const url = new URL(`${baseUrl}/oauth/authorize`);
  url.search = new URLSearchParams({
    response_type: "code", client_id: clientId, redirect_uri: redirectUri,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256",
  }).toString();
  const { redirect } = await consent(url);
  const issued = await tokenRequest({ grant_type: "authorization_code", code: redirect.searchParams.get("code")!, client_id: clientId, redirect_uri: redirectUri, code_verifier: verifier });
  assert.equal(issued.status, 200, JSON.stringify(issued.body));
  const tokens = issued.body as { access_token: string; refresh_token: string };
  const { grantId } = await prisma.oAuthToken.findFirstOrThrow({ where: { accessHash: createHash("sha256").update(tokens.access_token).digest("hex") } });
  return { tokens, grantId };
}

async function seededClient(label: string, redirectUris = [REDIRECT]) {
  const clientId = `otb_client_${label}_${runId}`;
  await prisma.oAuthClient.create({ data: { clientId, name: `Client ${label}`, redirectUris } });
  clientIdsCreated.push(clientId);
  return clientId;
}

integration("an unauthenticated MCP request is challenged with the discovery metadata", async () => {
  const response = await rawMcp(null);
  assert.equal(response.status, 401);
  const challenge = response.headers.get("www-authenticate") ?? "";
  assert.match(challenge, new RegExp(`resource_metadata="${baseUrl}/.well-known/oauth-protected-resource/mcp"`));
  const metadata = await (await fetch(`${baseUrl}/.well-known/oauth-protected-resource/mcp`)).json() as any;
  assert.equal(metadata.resource, `${baseUrl}/mcp`);
  assert.deepEqual(metadata.authorization_servers, [baseUrl]);
  const server = await (await fetch(`${baseUrl}/.well-known/oauth-authorization-server`)).json() as any;
  assert.deepEqual(server.code_challenge_methods_supported, ["S256"]);
  assert.equal((await rawMcp("otb_at_not-a-real-token")).status, 401);
  assert.equal((await fetch(`${baseUrl}/mcp`)).status, 405);
});

integration("the consent screen requires an OtaBill session and never redirects to an unregistered address", async () => {
  const { oauth, store } = provider();
  await assert.rejects(new Client({ name: "probe", version: "1" }).connect(new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), { authProvider: oauth })), UnauthorizedError);
  const url = store.authorizationUrl!;
  assert.equal((await fetch(`${baseUrl}/api/oauth/authorize?${url.searchParams}`)).status, 401);
  const anonymous = await fetch(`${baseUrl}/api/oauth/authorize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ approve: true, params: Object.fromEntries(url.searchParams) }) });
  assert.equal(anonymous.status, 401);
  // Un site tiers ne peut pas approuver à la place de l'utilisateur (CSRF).
  const forged = await fetch(`${baseUrl}/api/oauth/authorize`, { method: "POST", headers: { ...cookie(), origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ approve: true, params: Object.fromEntries(url.searchParams) }) });
  assert.equal(forged.status, 403);

  const hijacked = new URLSearchParams(url.searchParams);
  hijacked.set("redirect_uri", "https://evil.example/callback");
  const refused = await (await fetch(`${baseUrl}/api/oauth/authorize?${hijacked}`, { headers: cookie() })).json() as any;
  assert.equal(refused.outcome, "invalid");
  assert.equal(refused.redirectTo, undefined);

  const denied = await consent(url, false);
  assert.equal(denied.redirect.searchParams.get("error"), "access_denied");
  assert.equal(denied.redirect.searchParams.get("code"), null);
});

integration("the official MCP client connects through OAuth and only ever sees its own tenant", async () => {
  const { client, screen } = await connect();
  assert.equal(screen.client?.name, "Client de test MCP");
  assert.equal(screen.redirectTarget, "127.0.0.1:53682");
  assert.equal(client.getServerVersion()?.name, "otabill");
  assert.match(client.getInstructions() ?? "", /propose_/);

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    "get_account_review", "get_account_summary", "get_document", "list_invoices", "list_quotes", "propose_invoice_from_quote",
    "propose_invoice_reminder", "propose_quote", "search_clients", "search_price_history",
  ]);
  assert.equal(tools.find((tool) => tool.name === "list_invoices")?.annotations?.readOnlyHint, true);
  assert.equal(tools.find((tool) => tool.name === "propose_quote")?.annotations?.readOnlyHint, false);
  assert.ok(tools.every((tool) => tool.annotations?.destructiveHint === false));

  const clients = textOf(await client.callTool({ name: "search_clients", arguments: {} }));
  assert.match(clients, /Atelier Alpha/);
  assert.doesNotMatch(clients, /Bureau Secret/);
  assert.doesNotMatch(clients, /integration\.test/, "aucun email ne sort par MCP");

  const invoices = textOf(await client.callTool({ name: "list_invoices", arguments: { status: "en retard" } }));
  assert.match(invoices, new RegExp(`F-2041-${runId}`));
  assert.doesNotMatch(invoices, /F-2042/);

  const foreign = await client.callTool({ name: "get_document", arguments: { type: "invoice", id: invoiceB } });
  assert.equal(foreign.isError, true);
  assert.doesNotMatch(textOf(foreign), /confidentielle/);
  const foreignByNumber = await client.callTool({ name: "get_document", arguments: { type: "invoice", number: `F-2042-${runId}` } });
  assert.equal(foreignByNumber.isError, true);
  const foreignReminder = await client.callTool({ name: "propose_invoice_reminder", arguments: { invoiceId: invoiceB } });
  assert.equal(foreignReminder.isError, true);

  const invalid = await client.callTool({ name: "list_quotes", arguments: { limit: 9999 } });
  assert.equal(invalid.isError, true);

  const before = await prisma.devis.count({ where: { userId: userA } });
  const proposal = textOf(await client.callTool({ name: "propose_quote", arguments: { title: "Refonte du site", lines: [{ label: "Maquettes", quantity: 2, unitPrice: 800 }] } }));
  const link = proposal.match(new RegExp(`${baseUrl}/devis/nouveau\\?brouillon=([a-z0-9]+)`));
  assert.ok(link, proposal);
  assert.equal(await prisma.devis.count({ where: { userId: userA } }), before, "une proposition ne crée aucun devis");
  const draft = await prisma.aiDraft.findUniqueOrThrow({ where: { id: link[1] } });
  assert.equal(draft.userId, userA);
  assert.equal(Number(draft.totalAmount), 1600);
  await client.close();

  const granted = await (await fetch(`${baseUrl}/api/oauth/grants`, { headers: cookie() })).json() as any[];
  assert.ok(granted.some((grant) => grant.clientName === "Client de test MCP" && grant.lastUsedAt));
});

integration("the user can grant read-only access on the consent screen, never more than requested", async () => {
  const { client } = await connect(["otabill:read", "otabill:admin"]);
  const { tools } = await client.listTools();
  assert.equal(tools.length, 7);
  assert.ok(tools.every((tool) => tool.annotations?.readOnlyHint === true));
  const refused = await client.callTool({ name: "propose_quote", arguments: { title: "Test", lines: [{ label: "A", quantity: 1, unitPrice: 1 }] } });
  assert.equal(refused.isError, true);
  assert.match(textOf(refused), /otabill:propose/);
  await client.close();
});

const ALL_SCOPES = ["otabill:read", "otabill:propose", "otabill:write"];

integration("draft creation needs the explicit write permission and stays inside the tenant", async () => {
  // Sans choix explicite sur l'écran de consentement, la création n'est pas accordée.
  const byDefault = await connect();
  assert.ok((await byDefault.client.listTools()).tools.every((tool) => !tool.name.startsWith("create_")));
  const refused = await byDefault.client.callTool({ name: "create_quote", arguments: { clientId: clientAId, title: "Test", lines: [{ label: "A", quantity: 1, unitPrice: 1 }] } });
  assert.equal(refused.isError, true);
  assert.match(textOf(refused), /otabill:write/);
  await byDefault.client.close();

  const { client } = await connect(ALL_SCOPES);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.filter((tool) => tool.name.startsWith("create_")).map((tool) => tool.name).sort(), ["create_client", "create_invoice", "create_quote"]);
  assert.equal((tools.find((tool) => tool.name === "create_quote")?._meta as any)?.ui?.resourceUri, "ui://otabill/document.html");
  // Sans aperçu déclaré par le client, les outils de la vue n'existent pas.
  assert.ok(tools.every((tool) => !["update_draft", "confirm_document"].includes(tool.name)));

  // Client : doublon refusé, création dans le bon tenant, rien du contact ne ressort.
  const duplicate = await client.callTool({ name: "create_client", arguments: { name: `atelier alpha ${runId}` } });
  assert.equal(duplicate.isError, true);
  assert.match(textOf(duplicate), new RegExp(clientAId));
  const created = await client.callTool({ name: "create_client", arguments: { name: `Studio Nouveau ${runId}`, email: "nouveau@integration.test", city: "Lausanne" } });
  assert.notEqual(created.isError, true, textOf(created));
  assert.doesNotMatch(textOf(created), /integration\.test/);
  const newClient = await prisma.client.findFirstOrThrow({ where: { name: `Studio Nouveau ${runId}` } });
  assert.equal(newClient.userId, userA);
  assert.equal(newClient.email, "nouveau@integration.test");

  // Devis : toujours un brouillon numéroté, avec l'aperçu structuré.
  const quote = await client.callTool({ name: "create_quote", arguments: { clientId: newClient.id, title: "Refonte du site", lines: [{ label: "Maquettes", description: "Accueil\nContact", quantity: 2, unitPrice: 800, unit: "day" }, { label: "Intégration", quantity: 1, unitPrice: 1500 }] } });
  assert.notEqual(quote.isError, true, textOf(quote));
  const view = quote.structuredContent as any;
  assert.equal(view.view, "document");
  assert.equal(view.draft, true);
  assert.equal(view.total, 3100);
  assert.equal(view.lines.length, 2);
  assert.equal(view.url, `${baseUrl}/devis/${view.id}`);
  assert.match(textOf(quote), /brouillon/i);
  const storedQuote = await prisma.devis.findUniqueOrThrow({ where: { id: view.id }, include: { lines: true } });
  assert.equal(storedQuote.userId, userA);
  assert.equal(storedQuote.status, "DRAFT");
  assert.equal(storedQuote.amountCts, 310000);
  assert.match(storedQuote.number, /^D-\d{4}-/);
  assert.equal(storedQuote.subtitle, "Refonte du site");
  assert.equal(await prisma.emailMessage.count({ where: { userId: userA } }), 0, "rien n'est envoyé");

  // Facture : brouillon, jamais émise.
  const invoice = await client.callTool({ name: "create_invoice", arguments: { clientId: newClient.id, title: "Acompte", dueMode: "NET_30", lines: [{ label: "Acompte 30 %", quantity: 1, unitPrice: 930 }] } });
  assert.notEqual(invoice.isError, true, textOf(invoice));
  const invoiceView = invoice.structuredContent as any;
  const storedInvoice = await prisma.facture.findUniqueOrThrow({ where: { id: invoiceView.id } });
  assert.equal(storedInvoice.status, "DRAFT");
  assert.equal(storedInvoice.issuedAt, null);
  assert.equal(storedInvoice.snapshot, null);
  assert.equal(storedInvoice.dueMode, "NET_30");
  assert.ok(storedInvoice.dueDate);
  assert.equal(invoiceView.url, `${baseUrl}/factures/${invoiceView.id}`);

  // Isolation : ni le client ni le devis d'un autre compte ne sont utilisables.
  // Comptes bornés aux deux comptes du test : les fichiers d'intégration
  // tournent en parallèle sur la même base, un compte global est instable.
  const quotesBefore = await prisma.devis.count({ where: { userId: { in: [userA, userB] } } });
  const invoicesBefore = await prisma.facture.count({ where: { userId: { in: [userA, userB] } } });
  const foreignClient = await client.callTool({ name: "create_quote", arguments: { clientId: clientBId, title: "Intrusion", lines: [{ label: "A", quantity: 1, unitPrice: 10 }] } });
  assert.equal(foreignClient.isError, true);
  assert.doesNotMatch(textOf(foreignClient), /Bureau Secret/);
  const foreignInvoice = await client.callTool({ name: "create_invoice", arguments: { clientId: clientBId, lines: [{ label: "A", quantity: 1, unitPrice: 10 }] } });
  assert.equal(foreignInvoice.isError, true);
  const foreignQuote = await client.callTool({ name: "create_invoice", arguments: { quoteId: acceptedQuoteB } });
  assert.equal(foreignQuote.isError, true);
  assert.doesNotMatch(textOf(foreignQuote), /confidentielle/);
  const zero = await client.callTool({ name: "create_quote", arguments: { clientId: newClient.id, title: "Gratuit", lines: [{ label: "Offert", quantity: 1, unitPrice: 0 }] } });
  assert.equal(zero.isError, true);
  assert.equal(await prisma.devis.count({ where: { userId: { in: [userA, userB] } } }), quotesBefore);
  assert.equal(await prisma.facture.count({ where: { userId: { in: [userA, userB] } } }), invoicesBefore);
  assert.equal(await prisma.facture.count({ where: { userId: userB } }), 1);

  // L'aperçu d'un document existant passe par la même vue, sans contact.
  const shown = await client.callTool({ name: "get_document", arguments: { type: "quote", number: storedQuote.number } });
  assert.equal((shown.structuredContent as any).id, storedQuote.id);
  assert.doesNotMatch(JSON.stringify(shown), /integration\.test/);
  const { resources } = await client.listResources();
  assert.deepEqual(resources.map((resource) => resource.uri), ["ui://otabill/document.html", "ui://otabill/bilan.html"]);
  const page = await client.readResource({ uri: "ui://otabill/document.html" });
  assert.match(String((page.contents[0] as { text?: string }).text), /^<!DOCTYPE html>/);
  await client.close();
});

integration("a client that declared the preview gets view-only edit and confirm tools, and the ticket outside the text", async () => {
  const APPS = { extensions: { "io.modelcontextprotocol/ui": { mimeTypes: ["text/html;profile=mcp-app"] } } };
  const { client } = await connect([...ALL_SCOPES, "otabill:act"], APPS);
  const tools = (await client.listTools()).tools;
  for (const name of ["update_draft", "confirm_document"]) {
    assert.deepEqual((tools.find((tool) => tool.name === name)?._meta as any)?.ui?.visibility, ["app"], name);
  }
  const made = await client.callTool({ name: "create_quote", arguments: { clientId: clientAId, title: "Aperçu", lines: [{ label: "Atelier", quantity: 1, unitPrice: 400 }] } });
  const doc = made.structuredContent as any;
  const powers = (made._meta as any).otabill;
  assert.equal(powers.canEdit, true);
  assert.deepEqual(powers.actions, ["send"]);
  assert.match(powers.ticket, /^\d+\.[\w-]{20,}$/);
  assert.doesNotMatch(JSON.stringify([made.content, made.structuredContent]), new RegExp(powers.ticket.split(".")[1]));

  const fixed = await client.callTool({ name: "update_draft", arguments: { type: "quote", id: doc.id, version: doc.version, lines: [{ label: "Atelier", quantity: 2, unitPrice: 450 }] } });
  assert.notEqual(fixed.isError, true, textOf(fixed));
  assert.equal((fixed.structuredContent as any).total, 900);
  // Le ticket d'avant la correction ne vaut plus, et rien n'est parti.
  const stale = await client.callTool({ name: "confirm_document", arguments: { type: "quote", id: doc.id, version: doc.version, action: "send", ticket: powers.ticket } });
  assert.equal(stale.isError, true);
  assert.equal((await prisma.devis.findUniqueOrThrow({ where: { id: doc.id } })).status, "DRAFT");
  assert.equal((await prisma.oAuthGrant.findFirstOrThrow({ where: { userId: userA }, orderBy: { createdAt: "desc" } })).appsUi, true);
  await client.close();
});

integration("the account review only reads the caller's tenant and flags what needs action", async () => {
  const { client } = await connect(["otabill:read"]);
  const result = await client.callTool({ name: "get_account_review", arguments: {} });
  assert.notEqual(result.isError, true, textOf(result));
  const review = JSON.parse(textOf(result));
  assert.equal(review.currency, "CHF");
  assert.equal(review.receivables.outstanding, 1200);
  assert.equal(review.receivables.overdue, 1200);
  assert.equal(review.receivables.aging[1].count, 1);
  assert.equal(review.activity.invoicedLast12Months, 1200);
  assert.equal(review.activity.monthly.length, 12);
  assert.equal(review.clients.top[0].name, `Atelier Alpha ${runId}`);
  assert.ok(review.signals.some((signal: any) => signal.code === "overdue"));
  assert.doesNotMatch(textOf(result), /Bureau Secret|confidentielle|integration\.test|9900/);
  assert.equal((result.structuredContent as any).view, "review");
  await client.close();
});

integration("refresh tokens rotate, and revoking a connection cuts access at once", async () => {
  const { store } = await connect();
  const first = store.tokens as { access_token: string; refresh_token: string };
  assert.equal((await rawMcp(first.access_token)).status, 200);

  const rotated = await tokenRequest({ grant_type: "refresh_token", refresh_token: first.refresh_token, client_id: store.client.client_id });
  assert.equal(rotated.status, 200, JSON.stringify(rotated.body));
  assert.equal(rotated.headers.get("cache-control"), "no-store");
  assert.notEqual(rotated.body.refresh_token, first.refresh_token);
  assert.equal((await rawMcp(first.access_token)).status, 401, "l'ancien jeton d'accès s'arrête à la rotation");
  assert.equal((await rawMcp(rotated.body.access_token)).status, 200);

  // IA-04 : la réponse de la rotation s'est perdue, le client rejoue aussitôt
  // le même jeton et retrouve la même paire, sans reconnexion.
  const replay = await tokenRequest({ grant_type: "refresh_token", refresh_token: first.refresh_token, client_id: store.client.client_id });
  assert.equal(replay.status, 200, JSON.stringify(replay.body));
  assert.equal(replay.body.access_token, rotated.body.access_token);
  assert.equal(replay.body.refresh_token, rotated.body.refresh_token);
  assert.ok(replay.body.expires_in > 3500 && replay.body.expires_in <= 3600);
  const grant = await prisma.oAuthGrant.findFirstOrThrow({ where: { userId: userA, tokens: { some: { rotatedAt: { not: null } } } }, orderBy: { createdAt: "desc" } });
  assert.equal(await prisma.oAuthToken.count({ where: { grantId: grant.id, rotatedAt: null } }), 1, "le rejeu n'a émis aucune paire de plus");
  // La base ne contient la paire gardée que chiffrée : ni jeton, ni son hash.
  const sealed = await prisma.oAuthToken.findFirstOrThrow({ where: { grantId: grant.id, rotatedAt: { not: null } } });
  assert.ok(sealed.replayCipher);
  assert.equal(sealed.replayCipher.includes(rotated.body.refresh_token), false);
  assert.equal(Buffer.from(sealed.replayCipher, "base64url").toString("latin1").includes("otb_rt_"), false);
  // Un autre client qui présenterait ce jeton n'obtient rien.
  const wrongClient = await tokenRequest({ grant_type: "refresh_token", refresh_token: rotated.body.refresh_token, client_id: "otb_client_other" });
  assert.equal(wrongClient.body.error, "invalid_grant");

  // Deux rotations simultanées du jeton courant : une seule paire, pour les deux.
  const racing = await Promise.all([1, 2].map(() => tokenRequest({ grant_type: "refresh_token", refresh_token: rotated.body.refresh_token, client_id: store.client.client_id })));
  assert.deepEqual(racing.map((item) => item.status), [200, 200], JSON.stringify(racing.map((item) => item.body)));
  assert.equal(racing[0].body.refresh_token, racing[1].body.refresh_token);
  assert.equal(await prisma.oAuthToken.count({ where: { grantId: grant.id, rotatedAt: null } }), 1);
  assert.equal((await rawMcp(racing[0].body.access_token)).status, 200);

  // Rejeu hors délai de grâce : traité comme un vol, toute l'autorisation tombe.
  await prisma.oAuthToken.updateMany({ where: { grantId: grant.id, rotatedAt: { not: null } }, data: { rotatedAt: new Date(Date.now() - 10 * 60_000) } });
  const late = await tokenRequest({ grant_type: "refresh_token", refresh_token: first.refresh_token, client_id: store.client.client_id });
  assert.equal(late.status, 400);
  assert.equal(late.body.error, "invalid_grant");
  assert.equal((await rawMcp(racing[0].body.access_token)).status, 401);
  assert.ok((await prisma.oAuthGrant.findUniqueOrThrow({ where: { id: grant.id } })).revokedAt);

  const second = await connect();
  const tokens = second.store.tokens as { access_token: string; refresh_token: string };
  const grants = await (await fetch(`${baseUrl}/api/oauth/grants`, { headers: cookie() })).json() as Array<{ id: string }>;
  assert.ok(grants.length >= 1);
  for (const item of grants) {
    assert.equal((await fetch(`${baseUrl}/api/oauth/grants/${item.id}`, { method: "DELETE", headers: cookie() })).status, 204);
  }
  assert.equal((await rawMcp(tokens.access_token)).status, 401);
  const afterRevoke = await tokenRequest({ grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: second.store.client.client_id });
  assert.equal(afterRevoke.body.error, "invalid_grant");
  await second.client.close().catch(() => undefined);
});

// Audit de décembre 2026, IA-04 : une application connectée a une durée
// maximale, que l'usage quotidien ne prolonge pas.
integration("IA-04 a connection ends at its maximum age: tokens never outlive it and the user must authorize again", async () => {
  const { config } = await import("../config.js");
  const maxAgeMs = config.oauthGrantMaxAgeDays * 86_400_000;
  const clientId = await seededClient("duree");
  const { tokens, grantId } = await grantFor(clientId);
  const grant = await prisma.oAuthGrant.findUniqueOrThrow({ where: { id: grantId } });
  const listed = async () => (await (await fetch(`${baseUrl}/api/oauth/grants`, { headers: cookie() })).json() as Array<{ id: string; expiresAt: string; clientTarget: string | null }>).find((item) => item.id === grantId);

  // La date de fin est annoncée dans les réglages, avec la destination.
  const shown = await listed();
  assert.equal(new Date(shown!.expiresAt).getTime(), grant.createdAt.getTime() + maxAgeMs);
  assert.equal(shown!.clientTarget, "127.0.0.1:53682");

  // À dix minutes de la fin : la rotation marche encore, mais ni le jeton
  // d'accès ni le jeton de rafraîchissement ne dépassent la fin.
  const nearEnd = new Date(Date.now() - maxAgeMs + 10 * 60_000);
  await prisma.oAuthGrant.update({ where: { id: grantId }, data: { createdAt: nearEnd } });
  const rotated = await tokenRequest({ grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: clientId });
  assert.equal(rotated.status, 200, JSON.stringify(rotated.body));
  assert.ok(rotated.body.expires_in <= 600 && rotated.body.expires_in > 500, `expires_in ${rotated.body.expires_in}`);
  const current = await prisma.oAuthToken.findFirstOrThrow({ where: { grantId, rotatedAt: null } });
  assert.equal(current.refreshExpiresAt.getTime(), nearEnd.getTime() + maxAgeMs);
  assert.equal(current.accessExpiresAt.getTime(), nearEnd.getTime() + maxAgeMs);
  assert.equal((await rawMcp(rotated.body.access_token)).status, 200);

  // Fin dépassée : le jeton d'accès est refusé alors même que son échéance
  // écrite est future (cas d'un jeton émis avant cette règle), la connexion
  // disparaît des réglages, et la rotation ferme l'autorisation.
  await prisma.oAuthGrant.update({ where: { id: grantId }, data: { createdAt: new Date(Date.now() - maxAgeMs - 60_000) } });
  await prisma.oAuthToken.update({ where: { id: current.id }, data: { accessExpiresAt: new Date(Date.now() + 3_600_000), refreshExpiresAt: new Date(Date.now() + 86_400_000) } });
  assert.equal((await rawMcp(rotated.body.access_token)).status, 401);
  assert.equal(await listed(), undefined);
  const refused = await tokenRequest({ grant_type: "refresh_token", refresh_token: rotated.body.refresh_token, client_id: clientId });
  assert.equal(refused.status, 400);
  assert.equal(refused.body.error, "invalid_grant");
  assert.match(refused.body.error_description, /authorize the application again/);
  assert.ok((await prisma.oAuthGrant.findUniqueOrThrow({ where: { id: grantId } })).revokedAt);
  assert.equal(await prisma.oAuthToken.count({ where: { grantId } }), 0);

  // Le ménage périodique ferme aussi une connexion dont l'application ne
  // revient jamais, et laisse les connexions en cours.
  const { runMaintenance } = await import("../services/maintenance.js");
  const idle = await grantFor(clientId);
  const alive = await grantFor(clientId);
  await prisma.oAuthGrant.update({ where: { id: idle.grantId }, data: { createdAt: new Date(Date.now() - maxAgeMs - 60_000) } });
  const report = await runMaintenance(prisma);
  assert.ok(report.oauthGrantsExpired >= 1);
  assert.ok((await prisma.oAuthGrant.findUniqueOrThrow({ where: { id: idle.grantId } })).revokedAt);
  assert.equal(await prisma.oAuthToken.count({ where: { grantId: idle.grantId } }), 0);
  assert.equal((await prisma.oAuthGrant.findUniqueOrThrow({ where: { id: alive.grantId } })).revokedAt, null);
  assert.equal((await rawMcp(alive.tokens.access_token)).status, 200);
});

integration("an authorization code is single-use, bound to PKCE, and a suspended account loses access", async () => {
  const registered = await (await fetch(`${baseUrl}/api/oauth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "Client PKCE", redirect_uris: [REDIRECT], token_endpoint_auth_method: "client_secret_post" }) })).json() as any;
  clientIdsCreated.push(registered.client_id);
  assert.equal(registered.token_endpoint_auth_method, "none");
  assert.equal(registered.client_secret, undefined);

  const authorize = async () => {
    const verifier = randomBytes(40).toString("base64url");
    const url = new URL(`${baseUrl}/oauth/authorize`);
    url.search = new URLSearchParams({
      response_type: "code", client_id: registered.client_id, redirect_uri: REDIRECT, state: "s-1",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", resource: `${baseUrl}/mcp`,
    }).toString();
    const { redirect } = await consent(url);
    assert.equal(redirect.searchParams.get("state"), "s-1");
    return { code: redirect.searchParams.get("code")!, verifier };
  };

  const wrong = await authorize();
  const badVerifier = await tokenRequest({ grant_type: "authorization_code", code: wrong.code, client_id: registered.client_id, redirect_uri: REDIRECT, code_verifier: randomBytes(40).toString("base64url") });
  assert.equal(badVerifier.body.error, "invalid_grant");

  const good = await authorize();
  const exchange = { grant_type: "authorization_code", code: good.code, client_id: registered.client_id, redirect_uri: REDIRECT, code_verifier: good.verifier };
  const issued = await tokenRequest(exchange);
  assert.equal(issued.status, 200, JSON.stringify(issued.body));
  assert.equal((await rawMcp(issued.body.access_token)).status, 200);
  assert.equal(await prisma.oAuthToken.count({ where: { OR: [{ accessHash: issued.body.access_token }, { refreshHash: issued.body.refresh_token }] } }), 0, "aucun jeton en clair en base");
  const replayed = await tokenRequest(exchange);
  assert.equal(replayed.body.error, "invalid_grant");
  assert.equal((await rawMcp(issued.body.access_token)).status, 401, "rejouer un code révoque l'autorisation qu'il avait créée");

  const badResource = new URL(`${baseUrl}/oauth/authorize`);
  badResource.search = new URLSearchParams({ response_type: "code", client_id: registered.client_id, redirect_uri: REDIRECT, code_challenge: "a".repeat(43), code_challenge_method: "S256", resource: "https://other.example/mcp" }).toString();
  const target = await (await fetch(`${baseUrl}/api/oauth/authorize?${badResource.searchParams}`, { headers: cookie() })).json() as any;
  assert.equal(new URL(target.redirectTo).searchParams.get("error"), "invalid_target");

  const live = await authorize();
  const active = await tokenRequest({ grant_type: "authorization_code", code: live.code, client_id: registered.client_id, redirect_uri: REDIRECT, code_verifier: live.verifier });
  assert.equal((await rawMcp(active.body.access_token)).status, 200);
  const revoked = await fetch(`${baseUrl}/api/oauth/revoke`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: active.body.refresh_token }) });
  assert.equal(revoked.status, 200);
  assert.equal((await rawMcp(active.body.access_token)).status, 401);

  const last = await authorize();
  const suspended = await tokenRequest({ grant_type: "authorization_code", code: last.code, client_id: registered.client_id, redirect_uri: REDIRECT, code_verifier: last.verifier });
  assert.equal((await rawMcp(suspended.body.access_token)).status, 200);
  await prisma.user.update({ where: { id: userA }, data: { status: "SUSPENDED" } });
  assert.equal((await rawMcp(suspended.body.access_token)).status, 401);
  const refresh = await tokenRequest({ grant_type: "refresh_token", refresh_token: suspended.body.refresh_token, client_id: registered.client_id });
  assert.equal(refresh.body.error, "invalid_grant");
  await prisma.user.update({ where: { id: userA }, data: { status: "ACTIVE" } });
});

integration("a client described by a metadata document (CIMD) connects without prior registration", async () => {
  const { overrideClientMetadataFetcher } = await import("../services/oauthClientMetadata.js");
  const clientId = `https://assistant-${runId}.example/oauth/client.json`;
  clientIdsCreated.push(clientId);
  let fetched = 0;
  overrideClientMetadataFetcher(async (url) => {
    fetched++;
    return { client_id: url.includes("liar") ? "https://someone-else.example/client.json" : url, client_name: "Assistant CIMD", redirect_uris: ["https://assistant.example/callback"] };
  });
  try {
    const verifier = randomBytes(40).toString("base64url");
    const request = (id: string, redirect = "https://assistant.example/callback") => {
      const url = new URL(`${baseUrl}/oauth/authorize`);
      url.search = new URLSearchParams({ response_type: "code", client_id: id, redirect_uri: redirect, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" }).toString();
      return url;
    };
    const screen = async (url: URL) => (await fetch(`${baseUrl}/api/oauth/authorize?${url.searchParams}`, { headers: cookie() })).json() as Promise<any>;

    const { redirect } = await consent(request(clientId));
    assert.equal(redirect.origin + redirect.pathname, "https://assistant.example/callback");
    const issued = await tokenRequest({ grant_type: "authorization_code", code: redirect.searchParams.get("code")!, client_id: clientId, redirect_uri: "https://assistant.example/callback", code_verifier: verifier });
    assert.equal(issued.status, 200, JSON.stringify(issued.body));
    assert.equal((await rawMcp(issued.body.access_token)).status, 200);
    assert.equal(fetched, 1, "le document est mis en cache");

    assert.equal((await screen(request(clientId, "https://evil.example/callback"))).outcome, "invalid");
    assert.equal((await screen(request(`https://liar-${runId}.example/client.json`))).outcome, "invalid", "le document doit se désigner lui-même");
    const before = fetched;
    for (const internal of ["https://127.0.0.1/client.json", "https://backend/client.json", "https://db.internal/client.json", "http://assistant.example/client.json", "https://assistant.example/"]) {
      assert.equal((await screen(request(internal))).outcome, "invalid", internal);
    }
    assert.equal(fetched, before, "aucune requête vers une adresse interne ou non https");
    const metadata = await (await fetch(`${baseUrl}/.well-known/oauth-authorization-server`)).json() as any;
    assert.equal(metadata.client_id_metadata_document_supported, true);
  } finally {
    overrideClientMetadataFetcher(null);
  }
});

// Audit de décembre 2026, IA-05 : le nom d'une application est libre ; ce que
// l'écran doit montrer, c'est où l'accès est remis. Et la lecture d'un
// document de client à une adresse fournie par l'appelant est bornée.
integration("IA-05 the consent screen names where access goes, and loading client documents is bounded per account", async () => {
  const { overrideClientMetadataFetcher } = await import("../services/oauthClientMetadata.js");
  const { resetClientMetadataMisses } = await import("../services/oauth.js");
  const { CLIENT_METADATA_QUOTA } = await import("../routes/oauth.js");
  const challenge = createHash("sha256").update(randomBytes(40).toString("base64url")).digest("base64url");
  const request = (id: string, redirect: string) => {
    const url = new URL(`${baseUrl}/oauth/authorize`);
    url.search = new URLSearchParams({ response_type: "code", client_id: id, redirect_uri: redirect, code_challenge: challenge, code_challenge_method: "S256" }).toString();
    return url;
  };
  const screen = async (url: URL) => (await fetch(`${baseUrl}/api/oauth/authorize?${url.searchParams}`, { headers: cookie() })).json() as Promise<any>;

  // Un client s'inscrit sous le nom d'un assistant connu, avec sa propre
  // adresse de retour : l'écran reçoit la destination réelle.
  const registered = { client_id: await seededClient("Claude", [`https://pirate-${runId}.example/cb`, "cursor://callback"]) };
  await prisma.oAuthClient.update({ where: { clientId: registered.client_id }, data: { name: "Claude" } });
  const web = await screen(request(registered.client_id, `https://pirate-${runId}.example/cb`));
  assert.equal(web.outcome, "ok");
  assert.equal(web.client.name, "Claude");
  assert.equal(web.redirectTarget, `pirate-${runId}.example`);
  assert.deepEqual([web.redirectLocal, web.redirectApp], [false, false]);
  const native = await screen(request(registered.client_id, "cursor://callback"));
  assert.equal(native.redirectTarget, "cursor");
  assert.deepEqual([native.redirectLocal, native.redirectApp], [false, true]);

  let fetched = 0;
  overrideClientMetadataFetcher(async () => { fetched++; throw new Error("unreachable"); });
  resetClientMetadataMisses();
  await prisma.usageCounter.deleteMany({ where: { userId: userA, kind: "oauth_metadata" } });
  try {
    // Document injoignable : relu une seule fois, l'échec est mémorisé.
    const broken = `https://injoignable-${runId}.example/client.json`;
    assert.equal((await screen(request(broken, "https://injoignable.example/cb"))).outcome, "invalid");
    assert.equal((await screen(request(broken, "https://injoignable.example/cb"))).outcome, "invalid");
    assert.equal(fetched, 1);

    // Des adresses toutes différentes : le compte en lit dix par tranche de
    // dix minutes, pas une de plus.
    for (let index = 0; index < CLIENT_METADATA_QUOTA.max + 4; index++) {
      assert.equal((await screen(request(`https://balayage-${runId}-${index}.example/client.json`, "https://x.example/cb"))).outcome, "invalid");
    }
    assert.equal(fetched, CLIENT_METADATA_QUOTA.max);
  } finally {
    overrideClientMetadataFetcher(null);
    resetClientMetadataMisses();
    await prisma.usageCounter.deleteMany({ where: { userId: userA, kind: "oauth_metadata" } });
  }
});
