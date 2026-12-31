import { accountCurrency } from "../countries/index.js";
import type { Mailer } from "../services/mailer.js";
import { BUSINESS_TIME_ZONE, businessDay, formatDay } from "./calendar.js";
import { textToHtml } from "./documentEmail.js";
import { recordDocumentEvent } from "./documentEvents.js";
import { isValidEmail, resolveCommercialEmailIdentity } from "./emailIdentity.js";
import { fromCents } from "./money.js";
import { documentPdfFilename } from "./documentFile.js";

// Acceptation d'un devis sur sa page publique (audit de décembre 2026,
// MET-08). Avant, personne n'était prévenu : le prestataire devait ouvrir
// OtaBill pour l'apprendre, et le client n'avait aucune trace de son accord.
// Désormais le prestataire reçoit un e-mail, et le client une confirmation
// avec le PDF qu'il a accepté.
//
// Ces deux envois ne conditionnent jamais l'acceptation : elle est déjà
// enregistrée quand ils partent, et un échec du fournisseur d'e-mails est
// tracé dans l'historique du devis sans remonter au client.

type QuoteForAcceptance = {
  id: string;
  number: string;
  amountCts: number;
  currency?: string | null;
};

type Party = { name?: string | null; contact?: string | null; email?: string | null };

type Emitter = {
  email?: string | null;
  name?: string | null;
  company?: string | null;
  emailSenderName?: string | null;
  emailReplyTo?: string | null;
  defaultCurrency?: string | null;
  countryCode?: string | null;
};

export type AcceptanceFacts = {
  quote: QuoteForAcceptance;
  client: Party;
  emitter: Emitter;
  signerName: string;
  acceptedAt: Date;
};

function amountOf(facts: AcceptanceFacts): string {
  const currency = facts.quote.currency || accountCurrency(facts.emitter);
  return new Intl.NumberFormat("fr-CH", { style: "currency", currency }).format(fromCents(facts.quote.amountCts));
}

// « 15.12.2026 à 14:32 », en heure suisse comme toutes les dates des documents.
function momentOf(acceptedAt: Date): string {
  const time = new Intl.DateTimeFormat("fr-CH", { timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).format(acceptedAt);
  return `${formatDay(businessDay(acceptedAt))} à ${time}`;
}

// Une seule ligne, sans retour chariot : le nom saisi par le client finit dans
// un objet d'e-mail.
function oneLine(value: string | null | undefined, max = 120): string {
  return String(value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function senderName(emitter: Emitter): string {
  return oneLine(emitter.emailSenderName || emitter.company || emitter.name || "");
}

// E-mail au prestataire : la nouvelle, et la prochaine étape.
export function acceptanceOwnerEmail(facts: AcceptanceFacts, quoteUrl: string) {
  const signer = oneLine(facts.signerName);
  const clientName = oneLine(facts.client.name) || "Votre client";
  const text = [
    `Bonne nouvelle : le devis ${facts.quote.number} (${amountOf(facts)}) vient d'être accepté.`,
    "",
    `Client : ${clientName}`,
    `Accepté par : ${signer}`,
    `Le : ${momentOf(facts.acceptedAt)}`,
    "",
    "Prochaine étape : créer la facture, pré-remplie avec les lignes du devis.",
    quoteUrl,
  ].join("\n");
  return { subject: `Devis ${facts.quote.number} accepté par ${signer}`, text };
}

// Confirmation au client : ce qu'il a accepté, quand, et le PDF en pièce jointe.
export function acceptanceClientEmail(facts: AcceptanceFacts) {
  const from = senderName(facts.emitter);
  const greeting = oneLine(facts.client.contact) || oneLine(facts.client.name) || "Madame, Monsieur";
  const text = [
    `Bonjour ${greeting},`,
    "",
    `Nous confirmons votre accord sur le devis ${facts.quote.number} d'un montant de ${amountOf(facts)}, donné le ${momentOf(facts.acceptedAt)} par ${oneLine(facts.signerName)}.`,
    "",
    "Le devis accepté est joint à cet e-mail.",
    "",
    "Bien cordialement,",
    from || "Votre prestataire",
  ].join("\n");
  const subject = `Confirmation de votre accord : devis ${facts.quote.number}`;
  return { subject: from ? `${subject} — ${from}` : subject, text };
}

type Outcome = "sent" | "failed" | "skipped";

export async function notifyQuoteAccepted(
  deps: { prisma: any; mailer: Mailer; frontendUrl: string },
  input: {
    devisId: string;
    userId: string;
    signerName: string;
    acceptedAt: Date;
    // PDF accepté (celui du lien), joint à la confirmation du client.
    pdf: Buffer | null;
    // Lien utilisé pour accepter : son e-mail d'envoi donne l'adresse du client.
    publicAccessId?: string | null;
  },
): Promise<{ owner: Outcome; client: Outcome }> {
  const { prisma, mailer } = deps;
  const quote = await prisma.devis.findFirst({
    where: { id: input.devisId, userId: input.userId },
    select: { id: true, number: true, amountCts: true, currency: true, client: { select: { name: true, contact: true, email: true } } },
  });
  const emitter = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!quote || !emitter) return { owner: "skipped", client: "skipped" };

  const facts: AcceptanceFacts = {
    quote,
    client: quote.client ?? {},
    emitter,
    signerName: input.signerName,
    acceptedAt: input.acceptedAt,
  };

  // Le client reçoit sa confirmation là où il a reçu le devis : l'adresse du
  // lien utilisé, sinon celle du dernier envoi réussi, sinon celle de sa fiche.
  let clientTo: string | null = null;
  if (input.publicAccessId) {
    const linkMail = await prisma.emailMessage.findFirst({
      where: { publicAccessId: input.publicAccessId, userId: input.userId },
      select: { toEmail: true },
    });
    clientTo = isValidEmail(linkMail?.toEmail) ? linkMail.toEmail.trim() : null;
  }
  if (!clientTo) {
    const lastSent = await prisma.emailMessage.findFirst({
      where: { devisId: quote.id, userId: input.userId, status: "sent" },
      orderBy: { createdAt: "desc" },
      select: { toEmail: true },
    });
    clientTo = isValidEmail(lastSent?.toEmail) ? lastSent.toEmail.trim() : null;
  }
  if (!clientTo && isValidEmail(quote.client?.email)) clientTo = quote.client.email.trim();

  const sendOwner = async (): Promise<Outcome> => {
    if (!isValidEmail(emitter.email)) return "skipped";
    const mail = acceptanceOwnerEmail(facts, `${deps.frontendUrl.replace(/\/+$/, "")}/devis/${quote.id}`);
    try {
      await mailer.send({
        to: emitter.email.trim(),
        subject: mail.subject,
        text: mail.text,
        html: textToHtml(mail.text),
        idempotencyKey: `quote-accepted-owner-${quote.id}`,
      });
      return "sent";
    } catch {
      return "failed";
    }
  };

  const sendClient = async (): Promise<Outcome> => {
    if (!clientTo) return "skipped";
    const identity = resolveCommercialEmailIdentity(emitter);
    const mail = acceptanceClientEmail(facts);
    try {
      await mailer.send({
        to: clientTo,
        from: identity.from,
        replyTo: identity.replyTo,
        subject: mail.subject,
        text: mail.text,
        html: textToHtml(mail.text, { footer: true }),
        attachments: input.pdf ? [{ filename: documentPdfFilename({ docType: "devis", number: quote.number }), content: input.pdf, contentType: "application/pdf" }] : undefined,
        idempotencyKey: `quote-accepted-client-${quote.id}`,
      });
    } catch {
      await recordDocumentEvent(prisma, {
        userId: input.userId, docType: "devis", docId: quote.id, type: "FAILED", source: "system",
        dedupeKey: `FAILED:acceptance-confirmation:${quote.id}`,
        metadata: { purpose: "acceptance-confirmation" },
      });
      return "failed";
    }
    await recordDocumentEvent(prisma, {
      userId: input.userId, docType: "devis", docId: quote.id, type: "CONFIRMATION_SENT", source: "system",
      dedupeKey: `CONFIRMATION_SENT:${quote.id}`,
      metadata: { toEmail: clientTo },
    });
    return "sent";
  };

  const [owner, client] = await Promise.all([sendOwner(), sendClient()]);
  return { owner, client };
}
