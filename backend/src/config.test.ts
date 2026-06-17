import assert from "node:assert/strict";
import test from "node:test";
import { resolveCorsOrigin } from "./config.js";

test("CORS origin falls back to localhost outside production", () => {
  assert.equal(resolveCorsOrigin({}, "development"), "http://localhost:5173");
  assert.equal(resolveCorsOrigin({ CORS_ORIGIN: "   " }, "test"), "http://localhost:5173");
});

test("CORS origin is required in production", () => {
  assert.throws(
    () => resolveCorsOrigin({}, "production"),
    /CORS_ORIGIN environment variable is required in production/,
  );
  assert.throws(
    () => resolveCorsOrigin({ CORS_ORIGIN: "   " }, "production"),
    /CORS_ORIGIN environment variable is required in production/,
  );
});

test("CORS origin cannot be wildcard in production", () => {
  assert.throws(
    () => resolveCorsOrigin({ CORS_ORIGIN: "*" }, "production"),
    /CORS_ORIGIN must not be '\*' in production/,
  );
});

test("CORS origin trims explicit configured values", () => {
  assert.equal(resolveCorsOrigin({ CORS_ORIGIN: " https://otabill.com " }, "production"), "https://otabill.com");
});
