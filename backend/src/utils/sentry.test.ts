import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeSentryEvent } from "./sentry.js";

test("Sentry events drop URLs, bodies, cookies, query strings and auth headers", () => {
  const event = sanitizeSentryEvent({
    request: {
      url: "https://otabill.test/p/private-public-link-token",
      data: { password: "secret" }, cookies: { session: "secret" }, query_string: "token=secret",
      headers: { Authorization: "Bearer secret", Cookie: "session=secret", Accept: "application/json" },
    },
  });
  assert.deepEqual(event, { request: { headers: { Accept: "application/json" } } });
});
