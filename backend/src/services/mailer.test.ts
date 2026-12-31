import assert from "node:assert/strict";
import test from "node:test";
import { ResendMailer, PostmarkMailer, MailerError, MAIL_FAILURE_MESSAGES, classifyProviderFailure, createMailer, mailFailureMessage, type Mail } from "./mailer.js";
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

// MAIL-04 (audit de décembre 2026) : la réponse brute du fournisseur n'est
// plus montrée à l'utilisateur. Chaque refus a un motif, donc une phrase.
async function failWith(mailer: { send(mail: Mail): Promise<unknown> }, status: number, body: string) {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => ({ ok: false, status, text: async () => body } as any)) as typeof fetch;
  try {
    await mailer.send(baseMail);
  } catch (error) {
    return error as MailerError;
  } finally {
    globalThis.fetch = original;
  }
  throw new Error("le fournisseur simulé aurait dû refuser");
}

test("a Resend refusal is classified and worded for the user, the raw answer stays technical", async () => {
  const resend = new ResendMailer("re_key", SYSTEM_FROM);
  const testing = '{"statusCode":403,"name":"validation_error","message":"You can only send testing emails to your own email address (owner@example.test). To send emails to other recipients, please verify a domain."}';
  const sandbox = await failWith(resend, 403, testing);
  assert.equal(sandbox.code, "configuration");
  assert.equal(sandbox.outcome, "failed");
  assert.equal(sandbox.userMessage, MAIL_FAILURE_MESSAGES.configuration);
  assert.doesNotMatch(sandbox.userMessage, /Resend|403|testing|owner@example/);
  // Le détail technique est conservé tel quel dans `message`.
  assert.equal(sandbox.message, `Resend a répondu 403 : ${testing}`);

  assert.equal((await failWith(resend, 403, '{"statusCode":403,"name":"validation_error","message":"The mail.example.ch domain is not verified. Please, add and verify your domain."}')).code, "configuration");
  assert.equal((await failWith(resend, 401, '{"statusCode":401,"name":"validation_error","message":"API key is invalid"}')).code, "configuration");
  assert.equal((await failWith(resend, 400, '{"statusCode":400,"name":"validation_error","message":"API key is invalid"}')).code, "configuration");
  assert.equal((await failWith(resend, 422, '{"statusCode":422,"name":"validation_error","message":"Invalid `to` field. The email address needs to follow the `email@example.com` format."}')).code, "recipient_rejected");
  assert.equal((await failWith(resend, 422, '{"statusCode":422,"name":"validation_error","message":"Invalid `from` field."}')).code, "provider_rejected");
  assert.equal((await failWith(resend, 429, '{"statusCode":429,"name":"daily_quota_exceeded","message":"You have exceeded your daily email sending quota."}')).code, "rate_limited");
  assert.equal((await failWith(resend, 503, "upstream unavailable")).code, "provider_unavailable");
  assert.equal((await failWith(resend, 418, "")).code, "provider_rejected");
});

test("a Postmark refusal is classified from its error code", async () => {
  const postmark = new PostmarkMailer("tok", SYSTEM_FROM);
  assert.equal((await failWith(postmark, 422, '{"ErrorCode":406,"Message":"You tried to send to recipient(s) that have been marked as inactive."}')).code, "recipient_rejected");
  assert.equal((await failWith(postmark, 422, '{"ErrorCode":300,"Message":"Invalid \'To\' address: \'client\'."}')).code, "recipient_rejected");
  assert.equal((await failWith(postmark, 422, '{"ErrorCode":300,"Message":"Invalid \'From\' address: \'x\'."}')).code, "provider_rejected");
  assert.equal((await failWith(postmark, 422, '{"ErrorCode":400,"Message":"The \'From\' address you supplied is not a Sender Signature on your account."}')).code, "configuration");
  assert.equal((await failWith(postmark, 422, '{"ErrorCode":412,"Message":"While your account is pending approval, all recipient addresses must share the same domain as the \'From\' address."}')).code, "configuration");
  assert.equal((await failWith(postmark, 401, '{"ErrorCode":10,"Message":"Bad or missing Server API token."}')).code, "configuration");
  assert.equal((await failWith(postmark, 429, "")).code, "rate_limited");
  assert.equal((await failWith(postmark, 500, '{"ErrorCode":101}')).code, "provider_unavailable");
  assert.equal(classifyProviderFailure("postmark", 422, "not json"), "provider_rejected");
});

test("every failure has one stable French sentence, and an unknown outcome warns before resending", () => {
  const sentences = Object.values(MAIL_FAILURE_MESSAGES);
  assert.equal(new Set(sentences).size, sentences.length);
  for (const sentence of sentences) {
    assert.match(sentence, /^(L'e-mail n'est pas parti|L'envoi n'a pas pu être confirmé) : /);
    assert.doesNotMatch(sentence, /resend|postmark|provider|\{|\d{3}/i);
  }
  assert.equal(new MailerError("socket hang up", "unknown").userMessage, MAIL_FAILURE_MESSAGES.unconfirmed);
  assert.match(MAIL_FAILURE_MESSAGES.unconfirmed, /peut-être parti/);
  // Un MailerError sans motif, ou une erreur quelconque, garde une phrase sûre.
  assert.equal(new MailerError("rejected").userMessage, MAIL_FAILURE_MESSAGES.provider_rejected);
  assert.equal(mailFailureMessage(new TypeError("boom")), MAIL_FAILURE_MESSAGES.unconfirmed);
});
