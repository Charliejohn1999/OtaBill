import assert from "node:assert/strict";
import test from "node:test";
import { RuntimeMetrics } from "./runtimeMetrics.js";

test("runtime metrics use route templates and status classes, never concrete document ids", () => {
  const metrics = new RuntimeMetrics();
  const request = { method: "GET", routeOptions: { url: "/api/devis/:id" } } as never;
  metrics.onRequest(request);
  metrics.onResponse(request, { statusCode: 200 } as never);
  const output = metrics.render();
  assert.match(output, /route="\/api\/devis\/:id"/);
  assert.match(output, /status_class="2xx"/);
  assert.doesNotMatch(output, /secret-document-id/);
});

test("runtime metrics never expose a raw unmatched URL", () => {
  const metrics = new RuntimeMetrics();
  const request = { method: "GET", url: "/p/private-token", routeOptions: {} } as never;
  metrics.onRequest(request);
  metrics.onResponse(request, { statusCode: 404 } as never);
  assert.match(metrics.render(), /route="unmatched"/);
  assert.doesNotMatch(metrics.render(), /private-token/);
});
