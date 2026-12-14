import assert from "node:assert/strict";
import test from "node:test";
import { OTARIE_TOOLS } from "../otarie/tools.js";
import { handleMcpMessage, MCP_LATEST_PROTOCOL_VERSION, mcpToolsFor, proposalLink, type McpContext } from "./server.js";

// Protocole seul : aucun accès base tant qu'aucun outil n'est exécuté.
const noDatabase = new Proxy({}, { get() { throw new Error("database must not be reached"); } });
const ctx = (scopes: McpContext["scopes"] = ["otabill:read", "otabill:propose"]): McpContext => ({
  prisma: noDatabase as any, userId: "user-a", scopes, clientName: "Test", frontendUrl: "https://otabill.com/", serverVersion: "1.2.3",
});
const call = (message: unknown, scopes?: McpContext["scopes"]) => handleMcpMessage(message, ctx(scopes)) as Promise<any>;

test("initialize negotiates a supported protocol version and only declares tools", async () => {
  const same = await call({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "c", version: "1" } } });
  assert.equal(same.result.protocolVersion, "2025-06-18");
  assert.deepEqual(Object.keys(same.result.capabilities), ["tools"]);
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
  assert.equal((await call({ jsonrpc: "2.0", id: 3, method: "resources/list" })).error.code, -32601);
  assert.equal((await call({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "delete_everything" } })).error.code, -32602);
});

test("every exposed tool is read-only or a proposal, and scopes filter the list", async () => {
  const all = (await call({ jsonrpc: "2.0", id: 1, method: "tools/list" })).result.tools;
  assert.equal(all.length, OTARIE_TOOLS.length, "un nouvel outil Otarie doit être classé dans TOOL_META avant d'être exposé");
  for (const tool of all) {
    assert.equal(tool.annotations.destructiveHint, false);
    assert.equal(tool.annotations.openWorldHint, false);
    assert.equal(tool.annotations.readOnlyHint, !tool.name.startsWith("propose_"), tool.name);
    assert.equal(tool.inputSchema.type, "object");
    assert.doesNotMatch(tool.name, /^(create|update|delete|send|issue|pay)/);
  }
  assert.deepEqual(mcpToolsFor(["otabill:read"]).map((tool) => tool.name), ["search_clients", "list_quotes", "list_invoices", "get_document", "get_account_summary", "search_price_history"]);
  assert.deepEqual(mcpToolsFor([]), []);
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
