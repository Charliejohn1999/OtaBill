import assert from "node:assert/strict";
import test from "node:test";
import { ResendMailer, PostmarkMailer, MailerError, createMailer, type Mail } from "./mailer.js";
import { resolveCommercialEmailIdentity } from "../domain/emailIdentity.js";
import { config } from "../config.js";

const SYSTEM_FROM = "OtaBill <no-reply@mail.otabill.com>";

// Capture le corps JSON envoyé au provider en remplaçant fetch le temps du test.
async function captureBody(run: () => Promise<unknown>) {
  const original = globalThis.fetch;
  let body: any = null;
  globalThis.fetch = (async (_url: any, init: any) => {
    body = JSON.parse(init.body);
    return { ok: true, json: async () => ({ id: "x", MessageID: "x" }), text: async () => "" } as any;
  }) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
  return body;
}

const baseMail: Mail = { to: "client@x.com", subject: "S", text: "T" };

// 9. Emails système : sans `from`, le provider conserve l'identité par défaut (OtaBill).
test("Resend uses the default system from when no per-message from is set", async () => {
  const mailer = new ResendMailer("re_key", SYSTEM_FROM);
  const body = await captureBody(() => mailer.send(baseMail));
  assert.equal(body.from, SYSTEM_FROM);
  assert.equal(body.reply_to, undefined);
});

// Emails commerciaux : le `from` et le `reply_to` par message priment.
test("Resend uses the per-message from and reply_to when provided", async () => {
  const mailer = new ResendMailer("re_key", SYSTEM_FROM);
  const body = await captureBody(() =>
    mailer.send({ ...baseMail, from: "Atelier Dupont <documents@mail.otabill.com>", replyTo: "contact@atelierdupont.ch" }),
  );
  assert.equal(body.from, "Atelier Dupont <documents@mail.otabill.com>");
  assert.equal(body.reply_to, "contact@atelierdupont.ch");
});

// Bout-en-bout du header From : reproduit le scénario réel signalé.
// Vérifie la valeur EXACTE sérialisée pour le provider, pas seulement la
// valeur dans le domaine métier — c'est le maillon que les tests précédents
// (fake mailer enregistrant mail.from) ne validaient pas.
test("the full pipeline serializes 'Charles en pattes <documents@mail.otabill.com>' to the Resend from field", async () => {
  const identity = resolveCommercialEmailIdentity(
    { emailSenderName: "Charles en pattes", email: "charles@atelier.ch" },
    "documents@mail.otabill.com",
  );
  assert.equal(identity.from, "Charles en pattes <documents@mail.otabill.com>");

  const mailer = new ResendMailer("re_key", SYSTEM_FROM);
  const body = await captureBody(() =>
    mailer.send({ ...baseMail, from: identity.from, replyTo: identity.replyTo }),
  );
  // Le header From transmis à Resend porte bien le nom d'affichage.
  assert.equal(body.from, "Charles en pattes <documents@mail.otabill.com>");
  assert.notEqual(body.from, "documents@mail.otabill.com");
  assert.equal(body.reply_to, "charles@atelier.ch");
});

test("Postmark maps per-message from and ReplyTo, defaulting from to the system identity", async () => {
  const mailer = new PostmarkMailer("tok", SYSTEM_FROM);
  const commercial = await captureBody(() =>
    mailer.send({ ...baseMail, from: "Atelier Dupont <documents@mail.otabill.com>", replyTo: "contact@atelierdupont.ch" }),
  );
  assert.equal(commercial.From, "Atelier Dupont <documents@mail.otabill.com>");
  assert.equal(commercial.ReplyTo, "contact@atelierdupont.ch");

  const system = await captureBody(() => mailer.send(baseMail));
  assert.equal(system.From, SYSTEM_FROM);
  assert.equal(system.ReplyTo, undefined);
});

test("Resend forwards the send intent as the provider idempotency header", async () => {
  const original = globalThis.fetch;
  let headers: Record<string, string> = {};
  globalThis.fetch = (async (_url: any, init: any) => {
    headers = init.headers;
    return { ok: true, status: 200, json: async () => ({ id: "x" }), text: async () => "" } as any;
  }) as typeof fetch;
  try {
    await new ResendMailer("re_key", SYSTEM_FROM).send({ ...baseMail, idempotencyKey: "intent-provider-idempotency-1" });
  } finally {
    globalThis.fetch = original;
  }
  assert.equal(headers["Idempotency-Key"], "intent-provider-idempotency-1");
});

test("an ambiguous network error is UNKNOWN and is never retried", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    throw new TypeError("network reset");
  }) as typeof fetch;
  try {
    await assert.rejects(
      () => new ResendMailer("re_key", SYSTEM_FROM).send(baseMail),
      (error: any) => error instanceof MailerError && error.outcome === "unknown",
    );
  } finally {
    globalThis.fetch = original;
  }
  assert.equal(calls, 1);
});

test("a provider timeout is UNKNOWN and aborts the request", async () => {
  const originalFetch = globalThis.fetch;
  const originalTimeout = config.emailProviderTimeoutMs;
  let calls = 0;
  (config as any).emailProviderTimeoutMs = 10;
  globalThis.fetch = (async (_url: any, init: any) => {
    calls += 1;
    return new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
    });
  }) as typeof fetch;
  try {
    await assert.rejects(
      () => new ResendMailer("re_key", SYSTEM_FROM).send(baseMail),
      (error: any) => error instanceof MailerError && error.outcome === "unknown" && /Délai/.test(error.message),
    );
  } finally {
    globalThis.fetch = originalFetch;
    (config as any).emailProviderTimeoutMs = originalTimeout;
  }
  assert.equal(calls, 1);
});

test("explicit provider 5xx responses are retried with a provider idempotency key", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  let cancelled = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    if (calls === 1) {
      return {
        ok: false,
        status: 503,
        body: { cancel: async () => { cancelled += 1; } },
        text: async () => "unavailable",
      } as any;
    }
    return { ok: true, status: 200, json: async () => ({ id: "accepted" }), text: async () => "" } as any;
  }) as typeof fetch;
  try {
    assert.deepEqual(await new ResendMailer("re_key", SYSTEM_FROM).send({
      ...baseMail,
      idempotencyKey: "intent-safe-provider-retry-1",
    }), { id: "accepted" });
  } finally {
    globalThis.fetch = original;
  }
  assert.equal(calls, 2);
  assert.equal(cancelled, 1);
});

test("Postmark does not retry a 5xx because it has no idempotency contract", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return { ok: false, status: 503, text: async () => "unavailable" } as any;
  }) as typeof fetch;
  try {
    await assert.rejects(() => new PostmarkMailer("tok", SYSTEM_FROM).send(baseMail), /Postmark a répondu 503/);
  } finally {
    globalThis.fetch = original;
  }
  assert.equal(calls, 1);
});

test("the development console mailer never logs recipient, subject, body, or token", async () => {
  const originalInfo = console.info;
  const originalConfig = {
    nodeEnv: config.nodeEnv,
    resendApiKey: config.resendApiKey,
    postmarkServerToken: config.postmarkServerToken,
  };
  const entries: unknown[] = [];
  console.info = (...args: unknown[]) => { entries.push(args); };
  Object.assign(config, { nodeEnv: "development", resendApiKey: "", postmarkServerToken: "" });
  try {
    await createMailer().send({
      to: "secret-recipient@example.ch",
      subject: "secret-subject",
      text: "secret-body https://example.test/p/secret-token",
      html: "<p>secret-html</p>",
    });
  } finally {
    console.info = originalInfo;
    Object.assign(config, originalConfig);
  }
  const serialized = JSON.stringify(entries);
  assert.doesNotMatch(serialized, /secret-recipient|secret-subject|secret-body|secret-token|secret-html/);
  assert.match(serialized, /attachmentCount/);
});
