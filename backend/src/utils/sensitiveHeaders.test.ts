import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { setSensitiveResponseHeaders } from "./sensitiveHeaders.js";

test("all API responses are private and never cached", async () => {
  const app = Fastify({ logger: false });
  app.addHook("onRequest", setSensitiveResponseHeaders);
  app.get("/api/public/documents/token/pdf", async () => Buffer.from("%PDF"));
  app.get("/health", async () => ({ status: "ok" }));
  await app.ready();
  try {
    const sensitive = await app.inject({ method: "GET", url: "/api/public/documents/token/pdf" });
    assert.equal(sensitive.headers["cache-control"], "private, no-store, max-age=0");
    assert.equal(sensitive.headers.pragma, "no-cache");
    assert.equal(sensitive.headers.expires, "0");
    assert.equal(sensitive.headers["x-content-type-options"], "nosniff");

    const health = await app.inject({ method: "GET", url: "/health" });
    assert.equal(health.headers["cache-control"], undefined);
  } finally {
    await app.close();
  }
});
