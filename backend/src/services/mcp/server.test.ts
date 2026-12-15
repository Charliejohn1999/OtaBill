import assert from "node:assert/strict";
import test from "node:test";
import { OTARIE_TOOLS } from "../otarie/tools.js";
import { config } from "../../config.js";
import { usageCounterFake } from "../../testing/usageCounterFake.js";
import { handleMcpMessage, MCP_LATEST_PROTOCOL_VERSION, MCP_WRITE_LIMIT, mcpToolsFor, proposalLink, type McpContext } from "./server.js";
import { UI_RESOURCES } from "./ui.js";

// Protocole seul : aucun accès base tant qu'aucun outil n'est exécuté.
const noDatabase = new Proxy({}, { get() { throw new Error("database must not be reached"); } });
// Base réduite aux compteurs d'usage : les plafonds d'écriture y vivent
// (IA-03), toute autre table reste interdite.
const countersOnly = () => {
  const usageCounter = usageCounterFake();
  return new Proxy({ usageCounter } as Record<string, unknown>, {
    get(target, key) { if (key === "usageCounter") return target.usageCounter; throw new Error("database must not be reached"); },
  }) as any;
};
const NOW = new Date("2026-12-15T10:03:00Z");
const ctx = (scopes: McpContext["scopes"] = ["otabill:read", "otabill:propose"], prisma: any = noDatabase): McpContext => ({
  prisma, userId: "user-a", scopes, clientName: "Test", frontendUrl: "https://otabill.com/", serverVersion: "1.2.3", grantId: "grant-a", now: NOW,
});
const call = (message: unknown, scopes?: McpContext["scopes"], prisma?: any, over: Partial<McpContext> = {}) =>
  handleMcpMessage(message, { ...ctx(scopes, prisma), ...over }) as Promise<any>;

test("initialize negotiates a supported protocol version and declares tools and resources", async () => {
  const same = await call({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "c", version: "1" } } });
  assert.equal(same.result.protocolVersion, "2025-06-18");
  assert.deepEqual(Object.keys(same.result.capabilities), ["tools", "resources"]);
  assert.deepEqual(same.result.serverInfo, { name: "otabill", title: "OtaBill", version: "1.2.3" });
  const unknown = await call({ jsonrpc: "2.0", id: "a", method: "initialize", params: { protocolVersion: "2099-01-01" } });
  assert.equal(unknown.result.protocolVersion, MCP_LATEST_PROTOCOL_VERSION);
  assert.equal(unknown.id, "a");
});

test("notifications get no response and malformed messages get JSON-RPC errors", async () => {
  assert.equal(await call({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
  assert.equal(await call({ jsonrpc: "2.0", id: 4, result: {} }), null);
  assert.deepEqual(await call({ jsonrpc: "2.0", id: 2, method: "ping" }), { jsonrpc: "2.0", id: 2, result: {} });
  assert.equal((await call([{ jsonrpc: "2.0", id: 1, method: "ping" }])).error.code, -32600);
  assert.equal((await call({ id: 1, method: "ping" })).error.code, -32600);
  assert.equal((await call({ jsonrpc: "2.0", id: 3, method: "prompts/list" })).error.code, -32601);
  assert.equal((await call({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "delete_everything" } })).error.code, -32602);
});

const WRITE_TOOLS = ["create_client", "create_quote", "create_invoice"];
const APP_TOOLS = ["update_draft", "confirm_document"];
const EVERY_SCOPE: McpContext["scopes"] = ["otabill:read", "otabill:propose", "otabill:write", "otabill:act"];

test("tools are read-only, proposals or draft creation, and scopes filter the list", async () => {
  // Sans aperçu déclaré, même toutes les autorisations ne montrent aucun outil réservé à la vue.
  const all = (await call({ jsonrpc: "2.0", id: 1, method: "tools/list" }, EVERY_SCOPE)).result.tools;
  assert.equal(all.length, OTARIE_TOOLS.length + 1 + WRITE_TOOLS.length, "un nouvel outil doit être classé avant d'être exposé");
  for (const tool of all) {
    assert.equal(tool.annotations.destructiveHint, false);
    assert.equal(tool.annotations.openWorldHint, false);
    assert.equal(tool.annotations.readOnlyHint, !tool.name.startsWith("propose_") && !WRITE_TOOLS.includes(tool.name), tool.name);
    assert.equal(tool.inputSchema.type, "object");
    // Aucun outil ne modifie, ne supprime, n'émet, n'envoie ni n'encaisse.
    assert.doesNotMatch(tool.name, /^(update|delete|send|issue|pay|cancel|accept)/);
    if (tool.name.startsWith("create_")) assert.ok(WRITE_TOOLS.includes(tool.name), tool.name);
  }
  assert.deepEqual(mcpToolsFor(["otabill:read"]).map((tool) => tool.name), ["search_clients", "list_quotes", "list_invoices", "get_document", "get_account_summary", "search_price_history", "get_account_review"]);
  const withoutWrite = mcpToolsFor(["otabill:read", "otabill:propose"]).map((tool) => tool.name);
  assert.ok(WRITE_TOOLS.every((name) => !withoutWrite.includes(name)), "la création exige otabill:write");
  assert.deepEqual(mcpToolsFor([]), []);
});

test("draft creation is refused without the write scope, validated before the database and capped per connection", async () => {
  const db = countersOnly();
  const args = { clientId: "c1", title: "Site", lines: [{ label: "Maquette", quantity: 1, unitPrice: 100 }] };
  const refused = await call({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "create_quote", arguments: args } });
  assert.equal(refused.result.isError, true);
  assert.match(refused.result.content[0].text, /otabill:write/);

  const write: McpContext["scopes"] = ["otabill:read", "otabill:write"];
  const invalid = await call({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "create_quote", arguments: { ...args, status: "SENT" } } }, write, db);
  assert.equal(invalid.result.isError, true);
  assert.match(invalid.result.content[0].text, /Entrée invalide/);
  const noTarget = await call({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "create_invoice", arguments: { title: "x" } } }, write, db);
  assert.equal(noTarget.result.isError, true);

  // Les deux appels ci-dessus ont pris deux places ; le plafond coupe ensuite
  // avant tout accès aux données du compte.
  for (let index = 2; index < MCP_WRITE_LIMIT.max; index += 1) {
    await call({ jsonrpc: "2.0", id: 10 + index, method: "tools/call", params: { name: "create_invoice", arguments: {} } }, write, db);
  }
  const capped = await call({ jsonrpc: "2.0", id: 99, method: "tools/call", params: { name: "create_quote", arguments: args } }, write, db);
  assert.equal(capped.result.isError, true);
  assert.match(capped.result.content[0].text, /Plafond atteint : 30 écritures en 10 minutes/);
});

test("IA-03 the write cap lives in the database, per connection: no process memory, a second connection keeps its own allowance", async (t) => {
  const db = countersOnly();
  const write: McpContext["scopes"] = ["otabill:read", "otabill:write"];
  const attempt = (over: Partial<McpContext> = {}) =>
    call({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "create_invoice", arguments: {} } }, write, db, over);
  for (let index = 0; index < MCP_WRITE_LIMIT.max; index += 1) await attempt();
  assert.match((await attempt()).result.content[0].text, /Plafond atteint/);
  // Le décompte est une ligne de la table, pas un état du processus : une
  // autre instance, ou la même après un redémarrage, lit le même nombre.
  const rows = [...db.usageCounter.rows.values()].filter((row: any) => row.kind === "mcp_write" && row.scope === "grant-a");
  assert.deepEqual(rows.map((row: any) => row.count).sort(), [MCP_WRITE_LIMIT.max, MCP_WRITE_LIMIT.max]);
  // Une autre connexion du même compte n'est pas touchée.
  assert.match((await attempt({ grantId: "grant-b" })).result.content[0].text, /Entrée invalide/);
  // Dix minutes plus tard la fenêtre courte repart, le plafond du jour reste.
  const original = config.mcpWriteDailyLimit;
  config.mcpWriteDailyLimit = MCP_WRITE_LIMIT.max + 1;
  t.after(() => { config.mcpWriteDailyLimit = original; });
  const later = { now: new Date(NOW.getTime() + 11 * 60_000) };
  assert.match((await attempt(later)).result.content[0].text, /Entrée invalide/);
  assert.match((await attempt(later)).result.content[0].text, /Plafond atteint : 31 écritures par jour.*repart demain/);
});

test("previews are self-contained MCP Apps resources linked from their tools", async () => {
  const listed = (await call({ jsonrpc: "2.0", id: 1, method: "resources/list" })).result.resources;
  assert.deepEqual(listed.map((item: any) => item.uri), ["ui://otabill/document.html", "ui://otabill/bilan.html"]);
  assert.ok(listed.every((item: any) => item.mimeType === "text/html;profile=mcp-app"));
  const tools = mcpToolsFor(EVERY_SCOPE) as any[];
  const linked = Object.fromEntries(tools.filter((tool) => tool._meta).map((tool) => [tool.name, tool._meta.ui.resourceUri]));
  assert.deepEqual(linked, {
    get_document: "ui://otabill/document.html", create_quote: "ui://otabill/document.html",
    create_invoice: "ui://otabill/document.html", get_account_review: "ui://otabill/bilan.html",
  });
  for (const resource of UI_RESOURCES) {
    const read = (await call({ jsonrpc: "2.0", id: 2, method: "resources/read", params: { uri: resource.uri } })).result.contents[0];
    assert.equal(read.mimeType, "text/html;profile=mcp-app");
    assert.match(read.text, /^<!DOCTYPE html>/);
    assert.match(read.text, /ui\/initialize/);
    // Aucune ressource externe : la politique par défaut de l'hôte suffit.
    assert.doesNotMatch(read.text, /(src|href)=["']?https?:|@import|fetch\(|XMLHttpRequest|innerHTML/);
    // Seul l'aperçu d'un document appelle des outils, et seulement les deux réservés à la vue.
    const isDocument = resource.uri === "ui://otabill/document.html";
    assert.equal(read.text.includes("tools/call"), isDocument);
    assert.deepEqual([...read.text.matchAll(/run\("([a-z_]+)"/g)].map((match: RegExpMatchArray) => match[1]).sort(), isDocument ? ["confirm_document", "update_draft"] : []);
  }
  assert.equal((await call({ jsonrpc: "2.0", id: 3, method: "resources/read", params: { uri: "ui://otabill/other.html" } })).error.code, -32002);
  assert.deepEqual((await call({ jsonrpc: "2.0", id: 4, method: "resources/templates/list" })).result, { resourceTemplates: [] });
});

test("view-only tools are hidden from the assistant and refused without a declared preview", async () => {
  const hidden = mcpToolsFor(EVERY_SCOPE).map((tool) => tool.name);
  assert.ok(APP_TOOLS.every((name) => !hidden.includes(name)));
  const shown = mcpToolsFor(EVERY_SCOPE, true) as any[];
  for (const name of APP_TOOLS) {
    const tool = shown.find((item) => item.name === name);
    assert.deepEqual(tool._meta.ui.visibility, ["app"], name);
    assert.equal(tool._meta["ui/resourceUri"], undefined);
  }
  // Les autorisations restent nécessaires même avec l'aperçu.
  assert.ok(!mcpToolsFor(["otabill:read", "otabill:write"], true).some((tool) => tool.name === "confirm_document"));
  assert.ok(!mcpToolsFor(["otabill:read", "otabill:act"], true).some((tool) => tool.name === "update_draft"));

  const db = countersOnly();
  const args = { type: "invoice", id: "f1", version: 0, action: "issue", ticket: "x".repeat(40) };
  const noPreview = await call({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "confirm_document", arguments: args } }, EVERY_SCOPE);
  assert.equal(noPreview.result.isError, true);
  assert.match(noPreview.result.content[0].text, /réservé à l'aperçu/);
  const withPreview = (message: unknown, scopes: McpContext["scopes"]) => handleMcpMessage(message, { ...ctx(scopes, db), appsUi: true }) as Promise<any>;
  const noScope = await withPreview({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "confirm_document", arguments: args } }, ["otabill:read", "otabill:write"]);
  assert.match(noScope.result.content[0].text, /otabill:act/);
  // Ticket inventé : refus avant tout accès aux données du compte.
  const forged = await withPreview({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "confirm_document", arguments: args } }, EVERY_SCOPE);
  assert.equal(forged.result.isError, true);
  assert.match(forged.result.content[0].text, /plus valable/);
  // Chaque essai de confirmation compte dans le plafond des gestes du jour
  // de la connexion (IA-01) : deviner un ticket ne se tente pas sans fin.
  assert.equal(db.usageCounter.total("mcp_act"), 1);
});

test("initialize reports whether the client declared the preview extension", async () => {
  const seen: boolean[] = [];
  const init = (capabilities: unknown) => handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities } }, { ...ctx(), onAppsUi: async (declared) => { seen.push(declared); } });
  await init({});
  await init({ extensions: { "io.modelcontextprotocol/ui": { mimeTypes: ["text/html;profile=mcp-app"] } } });
  await init({ extensions: { other: {} } });
  assert.deepEqual(seen, [false, true, false]);
});

test("a tool outside the granted scope is refused before any database access", async () => {
  const refused = await call({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "propose_quote", arguments: { title: "x", lines: [] } } }, ["otabill:read"]);
  assert.equal(refused.result.isError, true);
  assert.match(refused.result.content[0].text, /otabill:propose/);
});

test("proposal links open the matching OtaBill screen", () => {
  assert.equal(proposalLink({ kind: "quote", draftId: "d1", clientId: "c1", clientName: "A", title: "t", currency: "CHF", total: 1, lines: [] }, "https://otabill.com/"), "https://otabill.com/devis/nouveau?brouillon=d1&client=c1");
  assert.equal(proposalLink({ kind: "reminder", invoiceId: "f 1", number: "F-1", clientName: "A", amount: 1, currency: "CHF", daysLate: 2 }, "https://otabill.com"), "https://otabill.com/factures/f%201?relance=1");
  assert.equal(proposalLink({ kind: "invoice_from_quote", quoteId: "q1", number: "D-1", clientName: "A", amount: 1, currency: "CHF" }, "https://otabill.com"), "https://otabill.com/factures/nouvelle?devis=q1");
});
