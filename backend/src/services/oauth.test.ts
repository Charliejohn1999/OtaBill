import assert from "node:assert/strict";
import test from "node:test";
import { buildRedirect, normalizeRedirectUri, oauthUrls, redirectUriMatches, resolveScopes } from "./oauth.js";

test("redirect URIs accept https, loopback http and app schemes only", () => {
  for (const uri of ["https://claude.ai/api/mcp/auth_callback", "http://localhost:6274/oauth/callback", "http://127.0.0.1:33418/cb", "http://[::1]:8080/cb", "cursor://anysphere.cursor-mcp/oauth/callback", "com.example.app:/oauth"]) {
    assert.equal(normalizeRedirectUri(uri), uri, uri);
  }
  for (const uri of ["http://example.com/cb", "javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "https://ok.example/cb#frag", "https://user:pw@ok.example/cb", "not a url", "", 42, null, `https://a.example/${"x".repeat(2100)}`]) {
    assert.equal(normalizeRedirectUri(uri), null, String(uri));
  }
});

test("redirect matching is exact, except the port of a loopback address", () => {
  const registered = ["https://app.example/cb", "http://127.0.0.1:1234/callback"];
  assert.equal(redirectUriMatches(registered, "https://app.example/cb"), true);
  assert.equal(redirectUriMatches(registered, "http://127.0.0.1:54321/callback"), true);
  assert.equal(redirectUriMatches(registered, "http://127.0.0.1:54321/other"), false);
  assert.equal(redirectUriMatches(registered, "http://localhost:1234/callback"), false);
  assert.equal(redirectUriMatches(registered, "https://app.example/cb/"), false);
  assert.equal(redirectUriMatches(registered, "https://app.example.evil.test/cb"), false);
  assert.equal(redirectUriMatches(registered, "https://app.example:8443/cb"), false);
});

test("scopes default to everything, ignore unknown values and keep a canonical order", () => {
  assert.deepEqual(resolveScopes(undefined), ["otabill:read", "otabill:propose", "otabill:write", "otabill:act"]);
  assert.deepEqual(resolveScopes(""), ["otabill:read", "otabill:propose", "otabill:write", "otabill:act"]);
  assert.deepEqual(resolveScopes("otabill:write otabill:read"), ["otabill:read", "otabill:write"]);
  assert.deepEqual(resolveScopes("otabill:propose  offline_access otabill:read"), ["otabill:read", "otabill:propose"]);
  assert.deepEqual(resolveScopes("otabill:read"), ["otabill:read"]);
  assert.equal(resolveScopes("admin"), null);
  assert.equal(resolveScopes(["otabill:read"]), null);
});

test("authorization responses keep the client's query and name the issuer", () => {
  const { issuer, resource, resourceMetadata } = oauthUrls("https://otabill.com/");
  assert.equal(resource, "https://otabill.com/mcp");
  assert.equal(resourceMetadata, "https://otabill.com/.well-known/oauth-protected-resource/mcp");
  const url = new URL(buildRedirect("https://app.example/cb?tenant=1", { code: "abc", state: null }, issuer));
  assert.equal(url.searchParams.get("tenant"), "1");
  assert.equal(url.searchParams.get("code"), "abc");
  assert.equal(url.searchParams.has("state"), false);
  assert.equal(url.searchParams.get("iss"), "https://otabill.com");
});
