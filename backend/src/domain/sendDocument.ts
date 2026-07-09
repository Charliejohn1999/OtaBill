import type { Mailer } from "../services/mailer.js";
import { MailerError } from "../services/mailer.js";
import { defaultEmailBody, defaultEmailSubject, textToHtml } from "./documentEmail.js";

// Envoi d'un document par email : sujet/message par défaut ou fournis, PDF en
// pièce jointe, enregistrement d'un EmailMessage (sent/failed), et le message
// serveur reste clair en cas d'échec (délivrabilité, domaine non vérifié…).

export class SendDocumentError extends Error {
  constructor(message: string, public readonly statusCode = 400) {
    super(message);
    this.name = "SendDocumentError";
  }
}

type SendInput = {
  docType: "devis" | "facture";
  doc: { id: string; number: string; amountCts: number; payment?: string | null };
  emitter: { name?: string | null; company?: string | null; email?: string | null; defaultCurrency?: string | null };
  client: { name?: string | null; contact?: string | null; email?: string | null };
  pdf: Buffer;
  body?: { to?: string | null; subject?: string | null; message?: string | null; ccSelf?: boolean };
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function sendDocumentEmail(prisma: any, userId: string, mailer: Mailer, input: SendInput) {
  const { docType, doc, emitter, client, pdf } = input;
  const to = (input.body?.to || client.email || "").trim();

  if (!to) {
    throw new SendDocumentError("Ce client n'a pas d'adresse email. Ajoute-la sur sa fiche ou saisis un destinataire.");
  }
  if (!EMAIL_RE.test(to)) {
    throw new SendDocumentError("Adresse email du destinataire invalide.");
  }

  const subject = (input.body?.subject || "").trim() || defaultEmailSubject(docType, doc, emitter);
  const text = (input.body?.message || "").trim() || defaultEmailBody(docType, doc, emitter, client);
  const cc = input.body?.ccSelf && emitter.email ? [emitter.email] : undefined;
  const filename = `${doc.number}.pdf`;

  const baseRecord = {
    userId,
    docType,
    devisId: docType === "devis" ? doc.id : null,
    factureId: docType === "facture" ? doc.id : null,
    toEmail: to,
    cc: cc?.join(", ") || null,
    subject,
    bodyText: text,
  };

  try {
    const result = await mailer.send({
      to,
      cc,
      subject,
      text,
      html: textToHtml(text),
      attachments: [{ filename, content: pdf, contentType: "application/pdf" }],
    });

    const record = await prisma.emailMessage.create({
      data: { ...baseRecord, status: "sent", providerId: result.id },
    });
    return { record, sent: true };
  } catch (error) {
    // L'échec d'envoi est tracé (statut failed) puis remonté : l'utilisateur
    // voit un message clair, et l'historique garde la trace de la tentative.
    const message = error instanceof MailerError ? error.message : "Envoi de l'email impossible.";
    await prisma.emailMessage.create({
      data: { ...baseRecord, status: "failed", error: message },
    });
    throw new SendDocumentError(`L'email n'a pas pu être envoyé : ${message}`, 502);
  }
}
