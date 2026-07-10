import assert from "node:assert/strict";
import test from "node:test";
import { ResendMailer, PostmarkMailer, type Mail } from "./mailer.js";
import { resolveCommercialEmailIdentity } from "../domain/emailIdentity.js";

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
