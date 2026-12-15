import assert from "node:assert/strict";
import test from "node:test";
import type Anthropic from "@anthropic-ai/sdk";
import { anthropicTurn, OtarieTruncatedError, replayableContent, runOtarieTurn, type ChatEvent, type ModelTurn, type TurnRequest } from "./chat.js";
import { displayMessages } from "../../routes/aiChat.js";

const account = { company: "Studio Martin", currency: "CHF", country: "CH", vatRegime: "FRANCHISE", now: new Date("2026-10-09T10:00:00Z") };
const toolContext = { prisma: {} as never, userId: "u1", currency: "CHF" as const, paymentTerms: null, prompt: "", now: account.now };

function message(content: unknown[], stop_reason: string): Anthropic.Beta.BetaMessage {
  return { id: "msg", type: "message", role: "assistant", model: "m", content, stop_reason, stop_sequence: null, usage: {} } as unknown as Anthropic.Beta.BetaMessage;
}

function scripted(replies: Anthropic.Beta.BetaMessage[]) {
  const requests: TurnRequest[] = [];
  const turn: ModelTurn = async (request, onText) => {
    requests.push(structuredClone(request));
    const reply = replies.shift()!;
    for (const block of reply.content) if (block.type === "text") onText(block.text);
    return reply;
  };
  return { turn, requests };
}

test("a tool round is appended whole, then the final answer", async () => {
  const { turn, requests } = scripted([
    message([{ type: "thinking", thinking: "", signature: "sig" }, { type: "tool_use", id: "t1", name: "unknown_tool", input: {} }], "tool_use"),
    message([{ type: "text", text: "Voilà." }], "end_turn"),
  ]);
  const events: ChatEvent[] = [];
  const history = [{ role: "user" as const, content: [{ type: "text" as const, text: "Bonjour" }] }, { role: "assistant" as const, content: [{ type: "text" as const, text: "Salut" }] }];
  const result = await runOtarieTurn({ history, userText: "Qui me doit ?", model: "m", effort: "medium", account, toolContext, turn, emit: (e) => events.push(e) });

  assert.deepEqual(result.appended.map((m) => m.role), ["user", "assistant", "user", "assistant"]);
  // Le bloc de réflexion est conservé tel quel pour le rejeu.
  assert.equal((result.appended[1].content as Array<{ type: string }>)[0].type, "thinking");
  const toolResult = (result.appended[2].content as Array<{ type: string; is_error?: boolean; tool_use_id: string }>)[0];
  assert.equal(toolResult.tool_use_id, "t1");
  assert.equal(toolResult.is_error, true);
  // L'historique précédent est envoyé inchangé, en tête.
  assert.deepEqual(requests[0].messages.slice(0, 2), history);
  assert.equal(requests[1].messages.length, 5);
  // Prompt système : bloc stable mis en cache, puis contexte du jour.
  assert.ok(requests[0].system[0].cache_control);
  assert.match(requests[0].system[1].text, /Devise du compte : CHF/);
  assert.deepEqual(events.map((e) => e.type), ["tool", "text"]);
});

test("a refusal stops the turn without inventing an answer", async () => {
  const { turn } = scripted([message([], "refusal")]);
  const events: ChatEvent[] = [];
  const result = await runOtarieTurn({ history: [], userText: "?", model: "m", effort: "low", account, toolContext, turn, emit: (e) => events.push(e) });
  assert.deepEqual(result.appended.map((m) => m.role), ["user"]);
  assert.equal(events[0].type, "notice");
});

test("a tool call cut off by max_tokens is never executed", async () => {
  const { turn } = scripted([message([{ type: "tool_use", id: "t1", name: "list_quotes", input: {} }], "max_tokens")]);
  await assert.rejects(
    runOtarieTurn({ history: [], userText: "x", model: "m", effort: "low", account, toolContext, turn, emit: () => {} }),
    OtarieTruncatedError,
  );
});

test("after a fallback, internal blocks of the declined attempt are dropped", () => {
  const content = [
    { type: "thinking", thinking: "", signature: "a" },
    { type: "text", text: "Début" },
    { type: "tool_use", id: "x", name: "list_quotes", input: {} },
    { type: "fallback", from: { model: "a" }, to: { model: "b" } },
    { type: "tool_use", id: "y", name: "list_quotes", input: {} },
  ] as unknown as Anthropic.Beta.BetaContentBlock[];
  assert.deepEqual(replayableContent(content).map((b) => (b as { id?: string; type: string }).id ?? b.type), ["text", "fallback", "y"]);
});

test("the interface sees text and proposal cards, never tool traffic", () => {
  const proposal = { kind: "reminder", invoiceId: "f1", number: "F-1", clientName: "A", amount: 10, currency: "CHF", daysLate: 3 };
  const items = displayMessages([
    { role: "user", content: [{ type: "text", text: "Relance F-1" }] },
    { role: "assistant", content: [{ type: "thinking", thinking: "" }, { type: "text", text: "Je regarde." }, { type: "tool_use", id: "t", name: "x", input: {} }] },
    { role: "user", content: [{ type: "tool_result", tool_use_id: "t", content: "{}" }] },
    { role: "assistant", content: [{ type: "text", text: "C'est prêt." }] },
    { role: "event", content: { proposals: [proposal] } },
  ]);
  assert.deepEqual(items, [
    { role: "user", text: "Relance F-1", proposals: [] },
    { role: "assistant", text: "Je regarde.\n\nC'est prêt.", proposals: [proposal] },
  ]);
});

// IA-06 (audit 12/2026) : avec claude-fable-5-2, un refus n'était pas rejoué
// sur le modèle de secours (modèle absent de la liste).
test("the server-side refusal fallback is requested for every model that offers it", async () => {
  const requests: Array<Record<string, unknown>> = [];
  const client = { beta: { messages: { stream: (params: Record<string, unknown>) => {
    requests.push(params);
    return { on() {}, finalMessage: async () => ({ content: [], stop_reason: "end_turn" }) };
  } } } } as unknown as Anthropic;
  const turn = anthropicTurn(client);
  const ask = (model: string) => turn({ model, effort: "medium", system: [], tools: [], messages: [] }, () => {});

  for (const model of ["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"]) {
    await ask(model);
    const sent = requests.at(-1)!;
    assert.deepEqual(sent.betas, ["server-side-fallback-2026-07-01"], model);
    assert.equal(sent.fallbacks, "default", model);
  }
  // Haiku n'a pas de repli serveur : le paramètre serait refusé.
  await ask("claude-haiku-5-5");
  assert.equal("fallbacks" in requests.at(-1)!, false);
  assert.equal("betas" in requests.at(-1)!, false);
});

// Audit de décembre 2026, IA-02.
test("IA-02 the provider's usage is reported after every model call, even when the turn then fails", async () => {
  const withUsage = (content: unknown[], stop: string, usage: Record<string, number>) => ({ ...message(content, stop), usage }) as unknown as Anthropic.Beta.BetaMessage;
  const { turn } = scripted([
    withUsage([{ type: "tool_use", id: "t1", name: "unknown_tool", input: {} }], "tool_use", { input_tokens: 900, output_tokens: 40 }),
    withUsage([{ type: "tool_use", id: "t2", name: "unknown_tool", input: {} }], "max_tokens", { input_tokens: 1200, output_tokens: 16000 }),
  ]);
  const seen: unknown[] = [];
  await assert.rejects(
    runOtarieTurn({ history: [], userText: "x", model: "m", effort: "low", account, toolContext, turn, emit: () => {}, onUsage: (usage) => seen.push(usage) }),
    OtarieTruncatedError,
  );
  assert.deepEqual(seen, [{ input_tokens: 900, output_tokens: 40 }, { input_tokens: 1200, output_tokens: 16000 }]);
});
