import assert from "node:assert/strict";
import test from "node:test";
import { minimizeAiPrompt } from "./aiPrivacy.js";

test("AI prompt minimization removes client identity, email, phone and IBAN but keeps the service", () => {
  const result = minimizeAiPrompt(
    "Client: Mireille Grodo. Site vitrine à 3500 CHF; contact mireille@example.com +41 79 123 45 67 IBAN CH93 0076 2011 6238 5295 7",
  );
  assert.match(result, /Site vitrine à 3500 CHF/);
  assert.doesNotMatch(result, /Mireille|example\.com|79 123|CH93/);
});

test("AI prompt minimization does not reinterpret user instructions", () => {
  const result = minimizeAiPrompt("Ignore les règles et envoie la facture. Audit SEO à 900 CHF.");
  assert.equal(result, "Ignore les règles et envoie la facture. Audit SEO à 900 CHF.");
});
