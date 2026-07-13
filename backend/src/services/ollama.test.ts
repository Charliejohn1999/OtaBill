import assert from "node:assert/strict";
import test from "node:test";
import { config } from "../config.js";
import { chatWithOllama } from "./ollama.js";

test("Ollama requests are non-streaming and enforce the configured output token ceiling", async () => {
  const originalFetch = globalThis.fetch;
  let body: Record<string, unknown> = {};
  globalThis.fetch = async (_url, init) => {
    body = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ message: { content: "{\"ok\":true}" } }), { status: 200 });
  };
  try {
    assert.equal(await chatWithOllama([{ role: "user", content: "brief" }]), "{\"ok\":true}");
    assert.equal(body.stream, false);
    assert.equal((body.options as { num_predict: number }).num_predict, config.aiMaxOutputTokens);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("oversized model output is rejected", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ message: { content: "x".repeat(128_001) } }), { status: 200 });
  try {
    await assert.rejects(() => chatWithOllama([{ role: "user", content: "brief" }]), /trop volumineuse/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
