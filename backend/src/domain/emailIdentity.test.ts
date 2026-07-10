import assert from "node:assert/strict";
import test from "node:test";
import {
  formatFromHeader,
  isValidEmail,
  resolveCommercialEmailIdentity,
  resolveReplyTo,
  resolveSenderName,
  sanitizeSenderName,
} from "./emailIdentity.js";

const ADDR = "documents@mail.otabill.com";

// 1. Nom d'expéditeur personnalisé prioritaire.
test("uses the custom sender name when set", () => {
  const id = resolveCommercialEmailIdentity(
    { emailSenderName: "Service facturation Dupont", company: "Dupont SA", name: "Jean", email: "jean@dupont.ch" },
    ADDR,
  );
  assert.equal(id.senderName, "Service facturation Dupont");
  assert.equal(id.from, "Service facturation Dupont <documents@mail.otabill.com>");
});

// 2. Sans nom personnalisé -> nom d'entreprise.
test("falls back to the company name when no custom sender name", () => {
  assert.equal(resolveSenderName({ company: "Atelier Dupont", name: "Jean", email: "jean@dupont.ch" }), "Atelier Dupont");
});

// 2b. Sans entreprise -> nom du compte -> "OtaBill".
test("falls back to account name then to OtaBill", () => {
  assert.equal(resolveSenderName({ name: "Jean Dupont" }), "Jean Dupont");
  assert.equal(resolveSenderName({}), "OtaBill");
});

// 3 & 4. Reply-To : personnalisé -> email du compte.
test("reply-to uses the custom address when valid", () => {
  assert.equal(resolveReplyTo({ emailReplyTo: "contact@atelierdupont.ch", email: "jean@dupont.ch" }), "contact@atelierdupont.ch");
});

test("reply-to falls back to the account email when no custom address", () => {
  assert.equal(resolveReplyTo({ email: "jean@dupont.ch" }), "jean@dupont.ch");
});

test("reply-to is null when neither custom nor account email is available", () => {
  assert.equal(resolveReplyTo({}), null);
});

// 5. Reply-To personnalisé invalide -> ignoré, repli sur le compte.
test("an invalid custom reply-to is ignored and falls back to the account email", () => {
  assert.equal(resolveReplyTo({ emailReplyTo: "pas-un-email", email: "jean@dupont.ch" }), "jean@dupont.ch");
  assert.equal(isValidEmail("pas-un-email"), false);
  assert.equal(isValidEmail("contact@atelierdupont.ch"), true);
});

// 6. Nom d'expéditeur avec injection d'en-tête -> nettoyé.
test("sanitizes header-injection attempts in the sender name", () => {
  const dirty = 'Dupont\r\nBcc: victime@x.com';
  const clean = sanitizeSenderName(dirty);
  assert.doesNotMatch(clean, /[\r\n]/);
  assert.equal(clean, "Dupont Bcc: victime@x.com");
  // Le From résolu ne contient jamais de saut de ligne.
  const id = resolveCommercialEmailIdentity({ emailSenderName: dirty, email: "a@b.co" }, ADDR);
  assert.doesNotMatch(id.from, /[\r\n]/);
});

test("caps the sender name length and strips quotes/backslashes", () => {
  assert.equal(sanitizeSenderName('Ab"c\\d'), "Abcd");
  assert.equal(sanitizeSenderName("x".repeat(200)).length, 78);
});

// Un nom contenant des caractères spéciaux RFC est encadré de guillemets.
test("quotes the display name when it contains RFC specials", () => {
  assert.equal(formatFromHeader("Dupont, Fils & Cie", ADDR), '"Dupont, Fils & Cie" <documents@mail.otabill.com>');
  assert.equal(formatFromHeader("Atelier Dupont", ADDR), "Atelier Dupont <documents@mail.otabill.com>");
});

// 10. Comptes existants sans les nouveaux champs : aucun crash, repli complet.
test("existing accounts without the new fields still resolve a valid identity", () => {
  const id = resolveCommercialEmailIdentity({ company: "Atelier Dupont", name: "Jean", email: "jean@dupont.ch" }, ADDR);
  assert.equal(id.from, "Atelier Dupont <documents@mail.otabill.com>");
  assert.equal(id.replyTo, "jean@dupont.ch");
});
