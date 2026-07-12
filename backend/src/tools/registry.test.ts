import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { registry } from "./index.js";
import { ToolRegistry } from "./registry.js";
import type { Tool } from "./types.js";

test("the active AI registry exposes only the read-only quote draft tool", () => {
  assert.deepEqual(registry.list().map((tool) => ({ name: tool.name, permissions: tool.permissions })), [
    { name: "draft_devis", permissions: ["read"] },
  ]);
});

test("tool inputs are strict before a handler can run", async () => {
  let called = false;
  const local = new ToolRegistry();
  local.register({
    definition: { name: "safe", description: "safe", category: "quotes", permissions: ["read"], params: [], output: { type: "object", description: "safe" }, examples: [] },
    inputSchema: z.object({ value: z.string() }).strict(),
    handler: async () => { called = true; return { success: true, data: {}, requiresConfirmation: false }; },
  });
  const result = await local.execute("safe", { value: "ok", action: "send" }, { userId: "u1", prisma: {} as never });
  assert.equal(result.success, false);
  assert.equal(called, false);
});

test("the registry refuses a tool that asks for a write-like permission", () => {
  const unsafe = {
    definition: { name: "unsafe", description: "unsafe", category: "invoices", permissions: ["send"], params: [], output: { type: "object", description: "unsafe" }, examples: [] },
    inputSchema: z.object({}).strict(),
    handler: async () => ({ success: true, data: {}, requiresConfirmation: false }),
  } as unknown as Tool;
  assert.throws(() => new ToolRegistry().register(unsafe), /forbidden permission/);
});
