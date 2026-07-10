import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { verifySvixSignature, safeCompare } from "./webhookVerify.js";

const SECRET = "whsec_" + Buffer.from("otabill-test-secret").toString("base64");

function sign(id: string, timestamp: string, body: string) {
  const bytes = Buffer.from(SECRET.replace(/^whsec_/, ""), "base64");
  return "v1," + createHmac("sha256", bytes).update(`${id}.${timestamp}.${body}`).digest("base64");
}

const now = () => String(Math.floor(Date.now() / 1000));

test("accepts a correctly signed payload", () => {
  const ts = now();
  const body = JSON.stringify({ type: "email.delivered" });
  assert.equal(
    verifySvixSignature({ secret: SECRET, id: "msg_1", timestamp: ts, body, signatureHeader: sign("msg_1", ts, body) }),
    true,
  );
});

test("rejects a tampered body", () => {
  const ts = now();
  const header = sign("msg_1", ts, JSON.stringify({ type: "email.delivered" }));
  assert.equal(
    verifySvixSignature({ secret: SECRET, id: "msg_1", timestamp: ts, body: JSON.stringify({ type: "email.opened" }), signatureHeader: header }),
    false,
  );
});

test("rejects a signature from a different secret", () => {
  const ts = now();
  const body = "{}";
  const bytes = Buffer.from("autre-secret");
  const bad = "v1," + createHmac("sha256", bytes).update(`msg_1.${ts}.${body}`).digest("base64");
  assert.equal(verifySvixSignature({ secret: SECRET, id: "msg_1", timestamp: ts, body, signatureHeader: bad }), false);
});

test("rejects an expired timestamp (replay protection)", () => {
  const old = String(Math.floor(Date.now() / 1000) - 3600);
  const body = "{}";
  assert.equal(
    verifySvixSignature({ secret: SECRET, id: "msg_1", timestamp: old, body, signatureHeader: sign("msg_1", old, body) }),
    false,
  );
});

test("rejects missing signature material", () => {
  assert.equal(verifySvixSignature({ secret: SECRET, id: "", timestamp: now(), body: "{}", signatureHeader: "" }), false);
});

test("safeCompare is length-aware and correct", () => {
  assert.equal(safeCompare("token-abc", "token-abc"), true);
  assert.equal(safeCompare("token-abc", "token-abd"), false);
  assert.equal(safeCompare("short", "longer-token"), false);
});
