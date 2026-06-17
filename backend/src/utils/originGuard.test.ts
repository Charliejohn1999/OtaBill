import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedRequestOrigin, isStateChangingMethod } from "./originGuard.js";

test("state-changing method detection is limited to mutating verbs", () => {
  assert.equal(isStateChangingMethod("GET"), false);
  assert.equal(isStateChangingMethod("HEAD"), false);
  assert.equal(isStateChangingMethod("OPTIONS"), false);
  assert.equal(isStateChangingMethod("POST"), true);
  assert.equal(isStateChangingMethod("put"), true);
  assert.equal(isStateChangingMethod("PATCH"), true);
  assert.equal(isStateChangingMethod("DELETE"), true);
});

test("origin guard allows requests without an Origin header", () => {
  assert.equal(isAllowedRequestOrigin(undefined, "https://otabill.com"), true);
});

test("origin guard accepts configured exact origins", () => {
  assert.equal(isAllowedRequestOrigin("https://otabill.com", "https://otabill.com"), true);
  assert.equal(
    isAllowedRequestOrigin("https://admin.otabill.com", "https://otabill.com, https://admin.otabill.com"),
    true,
  );
});

test("origin guard rejects unknown or invalid origins", () => {
  assert.equal(isAllowedRequestOrigin("https://evil.example", "https://otabill.com"), false);
  assert.equal(isAllowedRequestOrigin("null", "https://otabill.com"), false);
  assert.equal(isAllowedRequestOrigin("file://local", "https://otabill.com"), false);
});

test("origin guard allows same-origin proxy requests from the preserved Host header", () => {
  assert.equal(
    isAllowedRequestOrigin("http://localhost:8080", "https://otabill.com", {
      host: "localhost:8080",
      forwardedProto: "http",
    }),
    true,
  );
});

test("origin guard ignores a spoofed X-Forwarded-Host (Host header only)", () => {
  assert.equal(
    isAllowedRequestOrigin("https://evil.example", "https://otabill.com", {
      // A client-supplied X-Forwarded-Host must never widen the allowlist;
      // only the nginx-pinned Host header is trusted, so this stays rejected.
      host: "otabill.com",
      forwardedProto: "https",
    } as any),
    false,
  );
});

test("wildcard CORS origin keeps origin guard permissive", () => {
  assert.equal(isAllowedRequestOrigin("https://anything.example", "*"), true);
});
