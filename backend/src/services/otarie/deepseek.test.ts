import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { deepseekTurn, OtarieProviderError, toOpenAiMessages } from "./deepseek.js";
import { runOtarieTurn, type TurnRequest } from "./chat.js";

function sse(chunks: unknown[]) {
  return chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("") + "data: [DONE]\n\n";
}

async function fakeServer(handler: (body: any, res: http.ServerResponse) => void) {
  const requests: any[] = [];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => { raw += c; });
    req.on("end", () => {
      const body = JSON.parse(raw || "{}");
      requests.push({ body, auth: req.headers.authorization, url: req.url });
      handler(body, res);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${port}`, requests, close: () => new Promise<void>((r) => server.close(() => r())) };
}

const request = (messages: TurnRequest["messages"]): TurnRequest => ({
  model: "deepseek-chat",
  effort: "medium",
  system: [{ type: "text", text: "Système stable" }, { type: "text", text: "Contexte du jour" }],
  tools: [{ name: "list_invoices", description: "Factures", input_schema: { type: "object", properties: {} } }],
  messages,
});

test("the stored history is translated to the OpenAI format, tool results attached to their call", () => {
  const out = toOpenAiMessages(request([
    { role: "user", content: [{ type: "text", text: "Qui me doit ?" }] },
    { role: "assistant", content: [{ type: "thinking", thinking: "", signature: "s" }, { type: "text", text: "Je regarde." }, { type: "tool_use", id: "t1", name: "list_invoices", input: { status: "en retard" } }] } as never,
    { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "[]", is_error: true }] },
  ]));
  assert.deepEqual(out, [
    { role: "system", content: "Système stable\n\nContexte du jour" },
    { role: "user", content: "Qui me doit ?" },
    { role: "assistant", content: "Je regarde.", tool_calls: [{ id: "t1", type: "function", function: { name: "list_invoices", arguments: "{\"status\":\"en retard\"}" } }] },
    { role: "tool", tool_call_id: "t1", content: "ERREUR : []" },
  ]);
});

test("a streamed tool call split across chunks becomes a tool_use, then the loop answers", async () => {
  let call = 0;
  const server = await fakeServer((_body, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    call += 1;
    if (call === 1) {
      res.end(sse([
        { model: "deepseek-chat", choices: [{ delta: { tool_calls: [{ index: 0, id: "call_1", function: { name: "unknown_tool", arguments: "{\"q\":" } }] } }] },
        { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: "\"x\"}" } }] } }] },
        { choices: [{ delta: {}, finish_reason: "tool_calls" }] },
      ]));
    } else {
      res.end(sse([
        { choices: [{ delta: { content: "Aucune " } }] },
        { choices: [{ delta: { content: "facture." }, finish_reason: "stop" }] },
        // Dernier fragment : l'usage, demandé par stream_options.include_usage.
        { choices: [], usage: { prompt_tokens: 1200, completion_tokens: 30, prompt_cache_hit_tokens: 1000 } },
      ]));
    }
  });
  try {
    const turn = deepseekTurn({ apiKey: "sk-test", baseUrl: server.baseUrl });
    const texts: string[] = [];
    const usages: unknown[] = [];
    const result = await runOtarieTurn({
      history: [],
      userText: "Qui me doit ?",
      model: "deepseek-chat",
      effort: "medium",
      account: { company: "Studio", currency: "CHF", country: "CH", vatRegime: "FRANCHISE", now: new Date() },
      toolContext: { prisma: {} as never, userId: "u1", currency: "CHF", paymentTerms: null, prompt: "", now: new Date() },
      turn,
      emit: (event) => { if (event.type === "text") texts.push(event.delta); },
      onUsage: (usage) => usages.push(usage),
    });
    // IA-02 : l'usage est demandé au fournisseur et rendu au format Messages.
    assert.deepEqual(server.requests[0].body.stream_options, { include_usage: true });
    assert.deepEqual(usages, [{}, { input_tokens: 200, cache_read_input_tokens: 1000, output_tokens: 30 }]);
    assert.equal(server.requests[0].url, "/chat/completions");
    assert.equal(server.requests[0].auth, "Bearer sk-test");
    assert.equal(server.requests[0].body.stream, true);
    assert.ok(server.requests[0].body.tools.some((tool: { function: { name: string } }) => tool.function.name === "list_invoices"));
    const assistant = result.appended[1].content as Array<{ type: string; input?: unknown; id?: string }>;
    assert.deepEqual(assistant.find((b) => b.type === "tool_use"), { type: "tool_use", id: "call_1", name: "unknown_tool", input: { q: "x" } });
    // Second appel : l'appel d'outil et son résultat (erreur : outil inconnu) sont renvoyés.
    const second = server.requests[1].body.messages;
    assert.equal(second.at(-1).role, "tool");
    assert.equal(second.at(-1).tool_call_id, "call_1");
    assert.equal(texts.join(""), "Aucune facture.");
    assert.deepEqual(result.appended.map((m) => m.role), ["user", "assistant", "user", "assistant"]);
  } finally {
    await server.close();
  }
});

test("provider errors keep their HTTP status for a clear message", async () => {
  const server = await fakeServer((_body, res) => {
    res.writeHead(402, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { message: "Insufficient Balance" } }));
  });
  try {
    const turn = deepseekTurn({ apiKey: "sk-test", baseUrl: server.baseUrl });
    await assert.rejects(turn(request([{ role: "user", content: "x" }]), () => {}), (error: unknown) => {
      assert.ok(error instanceof OtarieProviderError);
      assert.equal(error.status, 402);
      assert.equal(error.message, "Insufficient Balance");
      return true;
    });
  } finally {
    await server.close();
  }
});
