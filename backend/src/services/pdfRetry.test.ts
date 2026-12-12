import assert from "node:assert/strict";
import test from "node:test";
import { config } from "../config.js";
import { renderPayload, PdfServiceError } from "./pdfService.js";
import { RuntimeMetrics } from "./runtimeMetrics.js";

test("PDF retries only transient responses with identical input", async t => {
  const bodies: unknown[] = [];
  t.mock.method(globalThis, "fetch", async (_: string, options: RequestInit) => {
    bodies.push(options.body);
    return bodies.length === 1 ? new Response(null, { status: 503 }) : new Response("%PDF-ok");
  });
  assert.equal((await renderPayload({ number: "A" })).toString(), "%PDF-ok");
  assert.deepEqual(bodies, ['{"number":"A"}', '{"number":"A"}']);
});

test("PDF rejects invalid input without retry", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 422 }));
  await assert.rejects(renderPayload({}), { status: 422 });
  assert.equal(fetch.mock.callCount(), 1);
});

test("PDF aborts stalled body without duplicating a slow render", async t => {
  const previous = { pdfBackupUrl: config.pdfBackupUrl, pdfServiceTimeoutMs: config.pdfServiceTimeoutMs };
  t.after(() => { Object.assign(config, previous); });
  Object.assign(config, { pdfBackupUrl: "http://backup", pdfServiceTimeoutMs: 200 });
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (url === "http://backup/render") return new Response("%PDF-backup");
    return new Response(new ReadableStream({
      start(controller) {
        options.signal!.addEventListener("abort", () => controller.error(new Error("aborted")));
      },
    }));
  });
  await assert.rejects(renderPayload({}), /expiré/);
  const metrics = new RuntimeMetrics().render();
  assert.match(metrics, /count\{target="primary",outcome="timeout"\} 1/);

});

test("PDF never persists HTML returned with HTTP 200", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("<html>"));
  await assert.rejects(renderPayload({}), PdfServiceError);
  assert.equal(fetch.mock.callCount(), 2);
});

for (const status of [502, 504, 0]) {
  test(`PDF switches to backup after ${status || "network failure"}`, async t => {
    const previous = config.pdfBackupUrl;
    t.after(() => { Object.assign(config, { pdfBackupUrl: previous }); });
    Object.assign(config, { pdfBackupUrl: "http://backup" });
    const calls: string[] = [];
    t.mock.method(globalThis, "fetch", async (url: string) => {
      calls.push(url);
      if (url === "http://backup/render") return new Response("%PDF-backup");
      if (!status) throw new TypeError("network failure");
      return new Response(null, { status });
    });
    assert.equal((await renderPayload({})).toString(), "%PDF-backup");
    assert.deepEqual(calls, [config.pdfServiceUrl + "/render", "http://backup/render"]);
  });
}

test("backup configuration preserves the entire primary deadline", async t => {
  const previous = { pdfBackupUrl: config.pdfBackupUrl, pdfServiceTimeoutMs: config.pdfServiceTimeoutMs };
  t.after(() => { Object.assign(config, previous); });
  Object.assign(config, { pdfBackupUrl: "http://backup", pdfServiceTimeoutMs: 300 });
  const fetch = t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    await new Promise(resolve => setTimeout(resolve, 200));
    options.signal!.throwIfAborted();
    return new Response("%PDF-slow");
  });
  assert.equal((await renderPayload({})).toString(), "%PDF-slow");
  assert.equal(fetch.mock.callCount(), 1);
});
