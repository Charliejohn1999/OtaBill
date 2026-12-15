import assert from "node:assert/strict";
import test from "node:test";
import { defaultEmailBody, defaultEmailSubject } from "./documentEmail.js";

const emitter = { company: "Studio Otarie", name: "Alex", defaultCurrency: "CHF" };
const client = { name: "Client SA", contact: "Jean Dupont" };

// MAIL-03 (audit de décembre 2026) : un avoir partait avec le texte d'une
// facture, « Je vous remercie par avance de son règlement » compris.
test("a credit note has its own subject and text, names its invoice and asks for no payment", () => {
  const credit = { number: "A-2026-0001", amountCts: -50_000, currency: "CHF", payment: "30 jours", kind: "CREDIT_NOTE", relatedNumber: "F-2026-0042" };
  assert.equal(defaultEmailSubject("facture", credit, emitter), "Avoir A-2026-0001 — Studio Otarie");
  const body = defaultEmailBody("facture", credit, emitter, client);
  assert.match(body, /^Bonjour Jean Dupont,/);
  assert.match(body, /l'avoir A-2026-0001 d'un montant de 500\.00\sCHF, établi sur la facture F-2026-0042\./);
  assert.match(body, /n'appelle aucun règlement de votre part/);
  assert.doesNotMatch(body, /-\s?500|−/);
  assert.doesNotMatch(body, /remercie par avance|Conditions de paiement|ci-joint la facture/);
  assert.ok(body.endsWith("Bien cordialement,\nStudio Otarie"));

  // Facture d'origine inconnue : le texte reste juste.
  const alone = defaultEmailBody("facture", { ...credit, relatedNumber: null }, emitter, client);
  assert.match(alone, /l'avoir A-2026-0001 d'un montant de 500\.00\sCHF\.\nIl n'appelle aucun règlement de votre part\./);
});

test("an invoice and a quote keep their own text", () => {
  const invoice = { number: "F-2026-0042", amountCts: 50_000, currency: "CHF", payment: "30 jours", kind: "INVOICE" };
  assert.equal(defaultEmailSubject("facture", invoice, emitter), "Facture F-2026-0042 — Studio Otarie");
  const body = defaultEmailBody("facture", invoice, emitter, client);
  assert.match(body, /ci-joint la facture F-2026-0042/);
  assert.match(body, /Conditions de paiement : 30 jours/);
  assert.match(body, /remercie par avance de son règlement/);
  // Le type « devis » ne lit jamais `kind`.
  assert.equal(defaultEmailSubject("devis", { number: "D-2026-0001", amountCts: 1000, kind: "CREDIT_NOTE" }, emitter), "Devis D-2026-0001 — Studio Otarie");
});
