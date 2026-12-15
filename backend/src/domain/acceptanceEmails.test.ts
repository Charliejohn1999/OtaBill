import assert from "node:assert/strict";
import test from "node:test";
import { acceptanceClientEmail, acceptanceOwnerEmail, notifyQuoteAccepted, type AcceptanceFacts } from "./acceptanceEmails.js";
import { MailerError, type Mail } from "../services/mailer.js";

// Audit de décembre 2026, MET-08 : l'acceptation d'un devis prévient le
// prestataire et confirme au client, sans jamais dépendre de ces envois.

const facts: AcceptanceFacts = {
  quote: { id: "devis-1", number: "D-2026-0003", amountCts: 50000, currency: "CHF" },
  client: { name: "Atelier Dubois Sàrl", contact: "Claire Dubois", email: "claire@atelier-dubois.example" },
  emitter: { email: "camille@studio.example", company: "Studio Lémanique", name: "Camille Roux", countryCode: "CH", defaultCurrency: "CHF" },
  signerName: "Claire Dubois",
  // 13:32 UTC le 15 décembre = 14:32 en heure suisse.
  acceptedAt: new Date("2026-12-15T13:32:00.000Z"),
};

test("MET-08 the owner email gives the news, who accepted, when in Swiss time, and the next step", () => {
  const mail = acceptanceOwnerEmail(facts, "https://app.example/devis/devis-1");
  assert.equal(mail.subject, "Devis D-2026-0003 accepté par Claire Dubois");
  assert.match(mail.text, /le devis D-2026-0003 \(.*500[.,]00.*\) vient d'être accepté/);
  assert.match(mail.text, /CHF/);
  assert.match(mail.text, /Client : Atelier Dubois Sàrl/);
  assert.match(mail.text, /Accepté par : Claire Dubois/);
  assert.match(mail.text, /Le : 15\.12\.2026 à 14:32/);
  assert.match(mail.text, /créer la facture/);
  assert.ok(mail.text.endsWith("https://app.example/devis/devis-1"));
});

test("MET-08 the client confirmation names the quote, the amount, the moment and the signer", () => {
  const mail = acceptanceClientEmail(facts);
  assert.equal(mail.subject, "Confirmation de votre accord : devis D-2026-0003 — Studio Lémanique");
  assert.match(mail.text, /^Bonjour Claire Dubois,/);
  assert.match(mail.text, /votre accord sur le devis D-2026-0003 d'un montant de .*500[.,]00.*, donné le 15\.12\.2026 à 14:32 par Claire Dubois\./);
  assert.match(mail.text, /Le devis accepté est joint/);
  assert.ok(mail.text.endsWith("Studio Lémanique"));
});

test("MET-08 a signer name cannot inject a second line into the subject", () => {
  const mail = acceptanceOwnerEmail({ ...facts, signerName: "Eve\r\nBcc: victim@example.test" }, "https://app.example/devis/devis-1");
  assert.equal(mail.subject.includes("\n"), false);
  assert.equal(mail.subject.includes("\r"), false);
  assert.equal(mail.subject, "Devis D-2026-0003 accepté par Eve Bcc: victim@example.test");
});

test("MET-08 a year-end acceptance is dated in Swiss time, not UTC", () => {
  // 23:30 UTC le 31 décembre = 00:30 le 1er janvier en Suisse.
  const mail = acceptanceOwnerEmail({ ...facts, acceptedAt: new Date("2026-12-31T23:30:00.000Z") }, "https://app.example/x");
  assert.match(mail.text, /Le : 01\.01\.2027 à 00:30/);
});

function fakePrisma(overrides: { linkEmail?: string | null; lastSent?: string | null; clientEmail?: string | null; ownerEmail?: string | null } = {}) {
  const events: any[] = [];
  return {
    events,
    devis: {
      findFirst: async () => ({
        id: "devis-1", number: "D-2026-0003", amountCts: 50000, currency: "CHF",
        client: { name: "Atelier Dubois Sàrl", contact: null, email: overrides.clientEmail === undefined ? "fiche@atelier-dubois.example" : overrides.clientEmail },
      }),
    },
    user: {
      findUnique: async () => ({
        id: "user-1", email: overrides.ownerEmail === undefined ? "camille@studio.example" : overrides.ownerEmail,
        company: "Studio Lémanique", countryCode: "CH", defaultCurrency: "CHF", emailReplyTo: "contact@studio.example",
      }),
    },
    emailMessage: {
      findFirst: async ({ where }: any) => {
        if (where.publicAccessId) return overrides.linkEmail ? { toEmail: overrides.linkEmail } : null;
        return overrides.lastSent ? { toEmail: overrides.lastSent } : null;
      },
    },
    documentEvent: {
      create: async ({ data }: any) => { events.push(data); return data; },
    },
  };
}

function capturingMailer(fail: (mail: Mail) => boolean = () => false) {
  const sent: Mail[] = [];
  return {
    sent,
    provider: "test",
    send: async (mail: Mail) => {
      if (fail(mail)) throw new MailerError("Resend a répondu 422 : domaine non vérifié");
      sent.push(mail);
      return { id: `id-${sent.length}` };
    },
  };
}

const input = { devisId: "devis-1", userId: "user-1", signerName: "Claire Dubois", acceptedAt: facts.acceptedAt, pdf: Buffer.from("%PDF-accepté"), publicAccessId: "access-1" };

test("MET-08 both emails leave: the owner at the account address, the client where the link was sent, with the accepted PDF", async () => {
  const prisma = fakePrisma({ linkEmail: "lien@atelier-dubois.example", lastSent: "ancien@atelier-dubois.example" });
  const mailer = capturingMailer();
  const result = await notifyQuoteAccepted({ prisma, mailer, frontendUrl: "https://app.example/" }, input);
  assert.deepEqual(result, { owner: "sent", client: "sent" });

  const owner = mailer.sent.find((mail) => mail.to === "camille@studio.example");
  assert.ok(owner, "le prestataire est prévenu");
  assert.equal(owner.from, undefined, "identité système pour la notification du compte");
  assert.equal(owner.attachments, undefined);
  assert.match(owner.text, /https:\/\/app\.example\/devis\/devis-1$/);

  const client = mailer.sent.find((mail) => mail.to === "lien@atelier-dubois.example");
  assert.ok(client, "le client reçoit la confirmation à l'adresse du lien");
  assert.match(String(client.from), /Studio Lémanique/);
  assert.equal(client.replyTo, "contact@studio.example");
  assert.equal(client.attachments?.length, 1);
  assert.equal(client.attachments?.[0].filename, "Devis D-2026-0003.pdf");
  assert.equal(client.attachments?.[0].content.toString(), "%PDF-accepté");
  assert.notEqual(owner.idempotencyKey, client.idempotencyKey);

  assert.deepEqual(prisma.events.map((event) => [event.type, event.metadata?.toEmail]), [["CONFIRMATION_SENT", "lien@atelier-dubois.example"]]);
});

test("MET-08 the client address falls back to the last sent email, then to the client record", async () => {
  const viaLastSent = capturingMailer();
  await notifyQuoteAccepted({ prisma: fakePrisma({ lastSent: "ancien@atelier-dubois.example" }), mailer: viaLastSent, frontendUrl: "https://app.example" }, input);
  assert.ok(viaLastSent.sent.some((mail) => mail.to === "ancien@atelier-dubois.example"));

  const viaRecord = capturingMailer();
  await notifyQuoteAccepted({ prisma: fakePrisma(), mailer: viaRecord, frontendUrl: "https://app.example" }, input);
  assert.ok(viaRecord.sent.some((mail) => mail.to === "fiche@atelier-dubois.example"));

  // Aucune adresse connue : seul le prestataire est prévenu.
  const none = capturingMailer();
  const prisma = fakePrisma({ clientEmail: null });
  const result = await notifyQuoteAccepted({ prisma, mailer: none, frontendUrl: "https://app.example" }, input);
  assert.deepEqual(result, { owner: "sent", client: "skipped" });
  assert.equal(none.sent.length, 1);
  assert.deepEqual(prisma.events, []);
});

test("MET-08 a provider failure is recorded on the quote and never thrown", async () => {
  const prisma = fakePrisma({ linkEmail: "lien@atelier-dubois.example" });
  const mailer = capturingMailer((mail) => mail.to === "lien@atelier-dubois.example");
  const result = await notifyQuoteAccepted({ prisma, mailer, frontendUrl: "https://app.example" }, input);
  assert.deepEqual(result, { owner: "sent", client: "failed" });
  assert.deepEqual(prisma.events.map((event) => [event.type, event.metadata?.purpose]), [["FAILED", "acceptance-confirmation"]]);

  const allDown = await notifyQuoteAccepted({ prisma: fakePrisma({ linkEmail: "lien@atelier-dubois.example" }), mailer: capturingMailer(() => true), frontendUrl: "https://app.example" }, input);
  assert.deepEqual(allDown, { owner: "failed", client: "failed" });
});
