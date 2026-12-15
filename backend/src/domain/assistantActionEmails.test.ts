import assert from "node:assert/strict";
import test from "node:test";
import { assistantActionEmail, notifyAssistantAction } from "./assistantActionEmails.js";

const urls = { document: "https://otabill.test/factures/f1", settings: "https://otabill.test/reglages" };
const at = new Date("2026-12-15T17:20:00Z");

test("IA-01 the owner notice names the document, the amount, the masked recipient, the application and the way out", () => {
  const issued = assistantActionEmail({ action: "issue", docType: "invoice", number: "F-2026-0012", amountCts: 120000, currency: "CHF", clientName: "Alpha SA", recipient: null, appName: "Claude", at }, urls);
  assert.equal(issued.subject, "Facture F-2026-0012 émise depuis Claude");
  assert.match(issued.text, /^La facture F-2026-0012 \(.*1.200\.00.*, client Alpha SA\) vient d'être émise depuis l'application connectée « Claude », le 15\.12\.2026 à 18:20\./);
  assert.match(issued.text, /Réglages, section « Applications connectées »/);
  assert.ok(issued.text.includes(urls.settings) && issued.text.includes(urls.document));

  const sent = assistantActionEmail({ action: "send", docType: "quote", number: "D-2026-0008", amountCts: 180000, currency: "CHF", clientName: "Alpha SA", recipient: "a•••@alpha.test", appName: "Claude", at }, urls);
  assert.equal(sent.subject, "Devis D-2026-0008 envoyé depuis Claude");
  assert.match(sent.text, /^Le devis D-2026-0008 \(.*\) vient d'être envoyé à Alpha SA \(a•••@alpha\.test\) depuis/);
  assert.equal(assistantActionEmail({ action: "send", docType: "invoice", number: "F-1", amountCts: 100, currency: "CHF", clientName: "A", recipient: null, appName: "Claude", at }, urls).subject, "Facture F-1 envoyée depuis Claude");
});

test("IA-01 the application name is declared by the application: it cannot break the subject line or grow without bound", () => {
  const mail = assistantActionEmail({ action: "issue", docType: "invoice", number: "F-1", amountCts: 100, currency: "CHF", clientName: "A", recipient: null, appName: `Claude\r\nBcc: tiers@ailleurs.test ${"x".repeat(300)}`, at }, urls);
  assert.doesNotMatch(mail.subject, /[\r\n]/);
  assert.ok(mail.subject.length < 130);
  const unnamed = assistantActionEmail({ action: "issue", docType: "invoice", number: null, amountCts: 100, currency: "CHF", clientName: "", recipient: null, appName: "  ", at }, urls);
  assert.equal(unnamed.subject, "Facture émise depuis une application connectée");
});

test("IA-01 the notice never blocks the action: a missing owner address is skipped, a provider failure is logged", async () => {
  const doc = { id: "f1", number: "F-1", amountCts: 100, currency: "CHF", client: { name: "Alpha", email: "alpha@alpha.test" } };
  const prisma = (email: string | null) => ({
    facture: { findFirst: async () => doc },
    devis: { findFirst: async () => null },
    user: { findUnique: async () => ({ email, defaultCurrency: "CHF", countryCode: "CH" }) },
  });
  const input = { userId: "u1", action: "send" as const, docType: "invoice" as const, docId: "f1", version: 3, appName: "Claude", at };
  const mails: any[] = [];
  const mailer = { send: async (mail: any) => { mails.push(mail); return { id: "1" }; } };
  assert.equal(await notifyAssistantAction({ prisma: prisma(null), mailer, frontendUrl: "https://otabill.test/" }, input), "skipped");
  assert.equal(await notifyAssistantAction({ prisma: prisma("moi@otabill.test"), mailer, frontendUrl: "https://otabill.test/" }, input), "sent");
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, "moi@otabill.test");
  assert.equal(mails[0].idempotencyKey, "assistant-send-f1-3");
  assert.match(mails[0].text, /a•••@alpha\.test/);
  assert.doesNotMatch(mails[0].text, /alpha@alpha\.test/);
  assert.match(mails[0].text, /https:\/\/otabill\.test\/factures\/f1/);
  const warned: string[] = [];
  const failing = { send: async () => { throw new Error("fournisseur en panne"); } };
  assert.equal(await notifyAssistantAction({ prisma: prisma("moi@otabill.test"), mailer: failing, frontendUrl: "https://otabill.test", log: { warn: (_details, message) => { warned.push(message); } } }, input), "failed");
  assert.deepEqual(warned, ["Assistant action notice not sent"]);
});
