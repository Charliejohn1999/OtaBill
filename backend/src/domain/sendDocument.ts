import type { Mailer } from "../services/mailer.js";
import { MailerError } from "../services/mailer.js";
import { defaultEmailBody, defaultEmailSubject, textToHtml } from "./documentEmail.js";
import { resolveCommercialEmailIdentity, type EmailIdentitySource } from "./emailIdentity.js";
import { recordDocumentEvent } from "./documentEvents.js";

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
  doc: { id: string; number: string; amountCts: number; currency?: string | null; payment?: string | null };
  emitter: EmailIdentitySource & { defaultCurrency?: string | null };
  client: { name?: string | null; contact?: string | null; email?: string | null };
  pdf: Buffer;
  body?: { to?: string | null; subject?: string | null; message?: string | null; ccSelf?: boolean };
  // Lien vers la page publique du document, ajouté au corps de l'email.
  publicUrl?: string | null;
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
  const baseText = (input.body?.message || "").trim() || defaultEmailBody(docType, doc, emitter, client);
  // Le lien public est toujours ajouté (même si l'utilisateur a édité le message)
  // pour que le client puisse consulter/accepter en ligne.
  const text = input.publicUrl
    ? `${baseText}\n\nConsulter le document en ligne : ${input.publicUrl}`
    : baseText;
  const cc = input.body?.ccSelf && emitter.email ? [emitter.email] : undefined;
  const filename = `${doc.number}.pdf`;

  // Identité commerciale : From = « Nom entreprise <documents@domaine> »,
  // Reply-To = adresse professionnelle configurée (repli sur l'email du compte).
  const identity = resolveCommercialEmailIdentity(emitter);

  const baseRecord = {
    userId,
    docType,
    devisId: docType === "devis" ? doc.id : null,
    factureId: docType === "facture" ? doc.id : null,
    toEmail: to,
    cc: cc?.join(", ") || null,
    // Traçabilité : l'en-tête From/Reply-To exact transmis au provider.
    fromHeader: identity.from,
    replyTo: identity.replyTo,
    subject,
    bodyText: text,
  };

  try {
    const result = await mailer.send({
      to,
      cc,
      from: identity.from,
      replyTo: identity.replyTo,
      subject,
      text,
      html: textToHtml(text, { footer: true }),
      attachments: [{ filename, content: pdf, contentType: "application/pdf" }],
    });

    const record = await prisma.emailMessage.create({
      data: { ...baseRecord, status: "sent", providerId: result.id },
    });
    // SENT = l'envoi a été accepté par le provider (pas un simple clic UI).
    await recordDocumentEvent(prisma, {
      userId,
      docType,
      docId: doc.id,
      type: "SENT",
      source: "system",
      providerEventId: result.id ?? null,
      metadata: { toEmail: to },
    });
    return { record, sent: true };
  } catch (error) {
    // L'échec de livraison est tracé (statut failed) et renvoyé comme une
    // réponse normale, pas une erreur serveur : la requête a bien abouti, seule
    // la remise a échoué. On évite ainsi qu'un proxy/LB en amont remplace le
    // corps d'une réponse 5xx par une page d'erreur générique et masque le vrai
    // motif (domaine non vérifié, délivrabilité…). L'appelant lit record.status.
    const message = error instanceof MailerError ? error.message : "Envoi de l'email impossible.";
    const record = await prisma.emailMessage.create({
      data: { ...baseRecord, status: "failed", error: `L'email n'a pas pu être envoyé : ${message}` },
    });
    await recordDocumentEvent(prisma, {
      userId,
      docType,
      docId: doc.id,
      type: "FAILED",
      source: "system",
      metadata: { toEmail: to },
    });
    return { record, sent: false };
  }
}
