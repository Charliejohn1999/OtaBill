import type Anthropic from "@anthropic-ai/sdk";
import type { ModelTurn, TurnRequest } from "./chat.js";

// Adaptateur DeepSeek (API compatible OpenAI, /chat/completions en streaming).
// La boucle d'Otarie et l'historique stocké restent au format Messages
// (blocs texte / tool_use / tool_result) : on traduit à l'aller et au retour,
// sans rien changer aux outils ni aux garde-fous.

export class OtarieProviderError extends Error {
  constructor(message: string, readonly status: number | null) {
    super(message);
    this.name = "OtarieProviderError";
  }
}

type OpenAiToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
type OpenAiMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: OpenAiToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

type Block = Record<string, unknown> & { type?: string };

const asBlocks = (content: unknown): Block[] => (typeof content === "string"
  ? [{ type: "text", text: content }]
  : Array.isArray(content) ? content as Block[] : []);

const toolResultText = (content: unknown) => (typeof content === "string"
  ? content
  : asBlocks(content).filter((block) => block.type === "text").map((block) => String(block.text ?? "")).join("\n"));

// Historique Messages -> messages OpenAI. Les blocs de réflexion (propres à un
// autre fournisseur) sont ignorés ; chaque tool_result devient un message
// « tool » rattaché à son appel.
export function toOpenAiMessages(request: Pick<TurnRequest, "system" | "messages">): OpenAiMessage[] {
  const out: OpenAiMessage[] = [{ role: "system", content: request.system.map((block) => block.text).join("\n\n") }];
  for (const message of request.messages) {
    const blocks = asBlocks(message.content);
    if (message.role === "assistant") {
      const text = blocks.filter((b) => b.type === "text").map((b) => String(b.text ?? "")).join("");
      const calls: OpenAiToolCall[] = blocks.filter((b) => b.type === "tool_use").map((b) => ({
        id: String(b.id),
        type: "function",
        function: { name: String(b.name), arguments: JSON.stringify(b.input ?? {}) },
      }));
      if (!text && calls.length === 0) continue;
      out.push({ role: "assistant", content: text || null, ...(calls.length ? { tool_calls: calls } : {}) });
      continue;
    }
    if (message.role !== "user") continue;
    for (const block of blocks.filter((b) => b.type === "tool_result")) {
      const content = toolResultText(block.content);
      out.push({ role: "tool", tool_call_id: String(block.tool_use_id), content: block.is_error ? `ERREUR : ${content}` : content });
    }
    const text = blocks.filter((b) => b.type === "text").map((b) => String(b.text ?? "")).join("\n").trim();
    if (text) out.push({ role: "user", content: text });
  }
  return out;
}

export function toOpenAiTools(tools: TurnRequest["tools"]) {
  return tools.map((tool) => ({
    type: "function" as const,
    function: { name: tool.name, description: tool.description ?? "", parameters: tool.input_schema },
  }));
}

const STOP_REASONS: Record<string, Anthropic.Beta.BetaStopReason> = {
  stop: "end_turn",
  tool_calls: "tool_use",
  length: "max_tokens",
  content_filter: "refusal",
};

type StreamState = {
  text: string;
  calls: Map<number, { id: string; name: string; arguments: string }>;
  finishReason: string | null;
  model: string;
  // Dernier fragment du flux (stream_options.include_usage).
  usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_cache_hit_tokens?: number };
};

// Applique un fragment de flux OpenAI (choices[0].delta) à l'état courant.
export function applyChunk(state: StreamState, chunk: unknown, onText: (delta: string) => void) {
  const data = chunk as { model?: string; usage?: StreamState["usage"] | null; choices?: Array<{ delta?: { content?: string | null; tool_calls?: Array<{ index?: number; id?: string; function?: { name?: string; arguments?: string } }> }; finish_reason?: string | null }> };
  if (data.model) state.model = data.model;
  if (data.usage) state.usage = data.usage;
  const choice = data.choices?.[0];
  if (!choice) return;
  const delta = choice.delta ?? {};
  if (delta.content) {
    state.text += delta.content;
    onText(delta.content);
  }
  for (const call of delta.tool_calls ?? []) {
    const index = call.index ?? 0;
    const current = state.calls.get(index) ?? { id: "", name: "", arguments: "" };
    if (call.id) current.id = call.id;
    if (call.function?.name) current.name += call.function.name;
    if (call.function?.arguments) current.arguments += call.function.arguments;
    state.calls.set(index, current);
  }
  if (choice.finish_reason) state.finishReason = choice.finish_reason;
}

// État final -> message au format Messages, tel que la boucle l'attend. Une
// entrée d'outil illisible est passée telle quelle : la validation de l'outil
// la refusera et le modèle recevra une erreur.
export function toMessage(state: StreamState): Anthropic.Beta.BetaMessage {
  const content: Array<Record<string, unknown>> = [];
  if (state.text) content.push({ type: "text", text: state.text, citations: null });
  [...state.calls.entries()].sort(([a], [b]) => a - b).forEach(([index, call]) => {
    let input: unknown;
    try {
      input = call.arguments.trim() ? JSON.parse(call.arguments) : {};
    } catch {
      input = { INVALID_JSON: call.arguments.slice(0, 2000) };
    }
    content.push({ type: "tool_use", id: call.id || `call_${index}`, name: call.name, input });
  });
  const hasTools = state.calls.size > 0;
  const stop = state.finishReason ? STOP_REASONS[state.finishReason] ?? "end_turn" : (hasTools ? "tool_use" : "end_turn");
  return {
    id: "deepseek",
    type: "message",
    role: "assistant",
    model: state.model,
    content,
    // Un appel d'outil complet n'est exécuté que si le flux s'est bien terminé.
    stop_reason: hasTools && stop === "end_turn" ? "tool_use" : stop,
    stop_sequence: null,
    // Même forme que l'API Messages : les jetons lus en cache sont comptés à
    // part des jetons d'entrée facturés plein tarif.
    usage: state.usage ? {
      input_tokens: Math.max(0, (state.usage.prompt_tokens ?? 0) - (state.usage.prompt_cache_hit_tokens ?? 0)),
      cache_read_input_tokens: state.usage.prompt_cache_hit_tokens ?? 0,
      output_tokens: state.usage.completion_tokens ?? 0,
    } : {},
  } as unknown as Anthropic.Beta.BetaMessage;
}

function errorMessage(status: number, body: string) {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    if (parsed.error?.message) return parsed.error.message;
  } catch { /* corps non JSON */ }
  return `HTTP ${status}`;
}

export function deepseekTurn(options: { apiKey: string; baseUrl: string; timeoutMs?: number }): ModelTurn {
  return async (request, onText, signal) => {
    const timeout = AbortSignal.timeout(options.timeoutMs ?? 120_000);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let response: Response;
    try {
      response = await fetch(`${options.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${options.apiKey}`, Accept: "text/event-stream" },
        body: JSON.stringify({
          model: request.model,
          messages: toOpenAiMessages(request),
          tools: toOpenAiTools(request.tools),
          tool_choice: "auto",
          stream: true,
          stream_options: { include_usage: true },
          max_tokens: 8000,
          temperature: 0.3,
        }),
        signal: combined,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new OtarieProviderError(error instanceof Error ? error.message : "connexion impossible", null);
    }
    if (!response.ok || !response.body) {
      throw new OtarieProviderError(errorMessage(response.status, await response.text().catch(() => "")), response.status);
    }

    const state: StreamState = { text: "", calls: new Map(), finishReason: null, model: request.model };
    const decoder = new TextDecoder();
    let buffer = "";
    const reader = response.body.getReader();
    const consume = (raw: string) => {
      for (const line of raw.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          applyChunk(state, JSON.parse(data), onText);
        } catch {
          // Fragment illisible : ignoré, le reste du flux reste exploitable.
        }
      }
    };
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      events.forEach(consume);
    }
    consume(buffer);
    return toMessage(state);
  };
}
