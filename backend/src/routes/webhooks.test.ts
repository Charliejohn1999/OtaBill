import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import Fastify from "fastify";
import { makeWebhookRoutes } from "./webhooks.js";

const SECRET = "whsec_" + Buffer.from("otabill-webhook-secret").toString("base64");

function svixHeaders(id: string, body: string) {
  const ts = String(Math.floor(Date.now() / 1000));
  const bytes = Buffer.from(SECRET.replace(/^whsec_/, ""), "base64");
  const sig = "v1," + createHmac("sha256", bytes).update(`${id}.${ts}.${body}`).digest("base64");
  return { "svix-id": id, "svix-timestamp": ts, "svix-signature": sig, "content-type": "application/json" };
}

function buildApp() {
  const events: any[] = [];
  const prisma = {
    emailMessage: {
      findUnique: async ({ where }: any) =>
        where.provider_providerId?.providerId === "email_123"
          ? { id: "em1", userId: "u1", docType: "devis", devisId: "d1", factureId: null }
          : null,
      findFirst: async () => null,
    },
    documentEvent: {
      create: async ({ data }: any) => {
        if (data.dedupeKey && events.some((e) => e.dedupeKey === data.dedupeKey)) {
          const err: any = new Error("dup");
          err.code = "P2002";
          throw err;
        }
        events.push(data);
        return data;
      },
    },
  };
  const app = Fastify({ logger: false });
  app.decorate("prisma", prisma as any);
  app.register(makeWebhookRoutes({ resendSecret: SECRET, postmarkToken: "pm-token" }), { prefix: "/api/webhooks" });
  return { app, events };
}

function resendBody(type: string, emailId = "email_123") {
  return JSON.stringify({ type, created_at: "2026-07-10T14:33:00Z", data: { email_id: emailId } });
}

test("a valid delivered webhook records one DELIVERED event", async () => {
  const { app, events } = buildApp();
  await app.ready();
  const body = resendBody("email.delivered");
  const res = await app.inject({ method: "POST", url: "/api/webhooks/email/resend", headers: svixHeaders("evt_1", body), payload: body });
  assert.equal(res.statusCode, 200);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "DELIVERED");
  assert.equal(events[0].source, "provider");
  assert.equal(events[0].devisId, "d1");
  await app.close();
});

test("the same webhook replayed does not create a duplicate event (idempotent)", async () => {
  const { app, events } = buildApp();
  await app.ready();
  const body = resendBody("email.delivered");
  const headers = svixHeaders("evt_1", body);
  await app.inject({ method: "POST", url: "/api/webhooks/email/resend", headers, payload: body });
  const res2 = await app.inject({ method: "POST", url: "/api/webhooks/email/resend", headers, payload: body });
  assert.equal(res2.statusCode, 200);
  assert.equal(events.length, 1);
  await app.close();
});

test("an invalid signature is rejected with 401 and records nothing", async () => {
  const { app, events } = buildApp();
  await app.ready();
  const body = resendBody("email.delivered");
  const headers = { ...svixHeaders("evt_1", body), "svix-signature": "v1,deadbeef" };
  const res = await app.inject({ method: "POST", url: "/api/webhooks/email/resend", headers, payload: body });
  assert.equal(res.statusCode, 401);
  assert.equal(events.length, 0);
  await app.close();
});

test("an unmapped event type is acknowledged but fabricates no event", async () => {
  const { app, events } = buildApp();
  await app.ready();
  const body = resendBody("email.delivery_delayed");
  const res = await app.inject({ method: "POST", url: "/api/webhooks/email/resend", headers: svixHeaders("evt_2", body), payload: body });
  assert.equal(res.statusCode, 200);
  assert.equal(events.length, 0);
  await app.close();
});

test("an uncorrelated message is acknowledged without an event", async () => {
  const { app, events } = buildApp();
  await app.ready();
  const body = resendBody("email.opened", "email_unknown");
  const res = await app.inject({ method: "POST", url: "/api/webhooks/email/resend", headers: svixHeaders("evt_3", body), payload: body });
  assert.equal(res.statusCode, 200);
  assert.equal(events.length, 0);
  await app.close();
});

test("delivered then opened yields two distinct events", async () => {
  const { app, events } = buildApp();
  await app.ready();
  const d = resendBody("email.delivered");
  await app.inject({ method: "POST", url: "/api/webhooks/email/resend", headers: svixHeaders("evt_1", d), payload: d });
  const o = resendBody("email.opened");
  await app.inject({ method: "POST", url: "/api/webhooks/email/resend", headers: svixHeaders("evt_2", o), payload: o });
  assert.deepEqual(events.map((e) => e.type), ["DELIVERED", "OPENED"]);
  await app.close();
});

test("postmark webhook requires the shared token", async () => {
  const { app, events } = buildApp();
  await app.ready();
  const body = JSON.stringify({ RecordType: "Delivery", MessageID: "email_123" });
  const bad = await app.inject({ method: "POST", url: "/api/webhooks/email/postmark", headers: { "content-type": "application/json" }, payload: body });
  assert.equal(bad.statusCode, 401);
  const querySecret = await app.inject({ method: "POST", url: "/api/webhooks/email/postmark?token=pm-token", headers: { "content-type": "application/json" }, payload: body });
  assert.equal(querySecret.statusCode, 401);
  const ok = await app.inject({ method: "POST", url: "/api/webhooks/email/postmark", headers: { "content-type": "application/json", authorization: "Bearer pm-token" }, payload: body });
  assert.equal(ok.statusCode, 200);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "DELIVERED");
  await app.close();
});
