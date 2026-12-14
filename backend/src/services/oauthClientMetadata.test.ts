import assert from "node:assert/strict";
import test from "node:test";
import { isClientMetadataUrl, isPublicAddress } from "./oauthClientMetadata.js";

test("a client metadata URL must be https on a public domain name, with a path", () => {
  for (const url of ["https://chatgpt.com/oauth/client.json", "https://claude.ai/oauth/mcp-oauth-client-metadata", "https://app.example.co.uk/a/b.json?v=1"]) {
    assert.equal(isClientMetadataUrl(url), true, url);
  }
  for (const url of [
    "http://chatgpt.com/oauth/client.json", "https://chatgpt.com/", "https://chatgpt.com", "https://127.0.0.1/client.json", "https://[::1]/client.json",
    "https://backend/client.json", "https://postgres.internal/client.json", "https://printer.local/client.json", "https://user:pw@a.example/c.json",
    "https://a.example/c.json#x", "https://a.example:8443/c.json", "https://a.example./c.json", "https://A.example/c.json", "otb_client_abc", 42, null,
  ]) {
    assert.equal(isClientMetadataUrl(url), false, String(url));
  }
});

test("only public addresses may be fetched", () => {
  for (const address of ["93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946", "8.8.8.8"]) assert.equal(isPublicAddress(address), true, address);
  for (const address of ["127.0.0.1", "10.1.2.3", "172.17.0.2", "192.168.1.10", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "::ffff:127.0.0.1", "not-an-ip"]) {
    assert.equal(isPublicAddress(address), false, address);
  }
});
