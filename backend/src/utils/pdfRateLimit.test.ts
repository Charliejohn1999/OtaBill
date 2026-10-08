import assert from "node:assert/strict";
import test from "node:test";
import { createPdfRateLimiter, PREVIEW_RATE_FACTOR } from "./pdfRateLimit.js";

function fakeReply() {
  return { statusCode: 200, headers: {} as Record<string, string>, header(k: string, v: string) { this.headers[k] = v; return this; }, code(c: number) { this.statusCode = c; return this; }, send() { return this; } };
}
const request = (method: string, userId = "user-a") => ({ method, user: { userId }, ip: "203.0.113.1", log: { warn() {} } });

test("document PDFs keep the configured limit", () => {
  const limit = createPdfRateLimiter({ max: 30, windowMs: 60_000, now: () => 1_000 });
  for (let i = 0; i < 30; i++) assert.equal(limit(request("GET"), fakeReply()), false);
  const reply = fakeReply();
  assert.equal(limit(request("GET"), reply), true);
  assert.equal(reply.statusCode, 429);
  assert.equal(reply.headers["Retry-After"], "60");
});

test("editor previews have their own, wider counter", () => {
  const limit = createPdfRateLimiter({ max: 30, windowMs: 60_000, now: () => 1_000 });
  for (let i = 0; i < 30; i++) limit(request("GET"), fakeReply());
  // Le quota des PDF est épuisé, les aperçus restent disponibles.
  for (let i = 0; i < 30 * PREVIEW_RATE_FACTOR; i++) assert.equal(limit(request("POST"), fakeReply()), false);
  assert.equal(limit(request("POST"), fakeReply()), true);
  // Un autre utilisateur n'est pas affecté.
  assert.equal(limit(request("POST", "user-b"), fakeReply()), false);
});

test("counters reset after the window", () => {
  let t = 0;
  const limit = createPdfRateLimiter({ max: 1, windowMs: 60_000, now: () => t });
  assert.equal(limit(request("GET"), fakeReply()), false);
  assert.equal(limit(request("GET"), fakeReply()), true);
  t = 60_001;
  assert.equal(limit(request("GET"), fakeReply()), false);
});
