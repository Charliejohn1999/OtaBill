import type { Mailer } from "../services/mailer.js";
import { MailerError, mailFailureMessage } from "../services/mailer.js";
import { defaultEmailBody, defaultEmailSubject, textToHtml } from "./documentEmail.js";
import { resolveCommercialEmailIdentity, type EmailIdentitySource } from "./emailIdentity.js";
import { recordDocumentEvent } from "./documentEvents.js";
import { documentPdfFilename } from "./documentFile.js";
import { config } from "../config.js";
import { dayPeriod, noteQuotaReached, takeUsage, usageCount, type UsageKey } from "../services/usage.js";
import { createHash } from "node:crypto";

// Envoi d'un document par email : réservation outbox avant réseau, PDF/lien
// versionnés, puis état queued/sending/sent/failed/unknown. Le message serveur
// reste clair en cas d'échec (délivrabilité, domaine non vérifié…).

export class SendDocumentError extends Error {
  // `code` : motif stable, lu par l'écran d'envoi (RECIPIENT_NOT_CONFIRMED,
  // EMAIL_DAILY_LIMIT).
  constructor(message: string, public readonly statusCode = 400, public readonly code?: string) {
    super(message);
    this.name = "SendDocumentError";
  }
}

// Réponse HTTP d'un refus d'envoi, partagée par les routes.
export function sendErrorBody(error: SendDocumentError) {
  return error.code ? { error: error.message, code: error.code } : { error: error.message };
}

// Plafond quotidien d'e-mails de documents par compte (audit de décembre
// 2026, SEC-03). Ces e-mails partent du domaine de la plateforme vers des
// adresses choisies par le compte : sans plafond, un compte compromis pouvait
// en envoyer autant qu'il voulait et abîmer la réputation du domaine pour
// tous. Relances automatiques comprises.
class EmailQuotaReached extends Error {}

export function emailQuotaMessage(limit: number) {
  return `La limite de ${limit} e-mail${limit > 1 ? "s" : ""} par jour est atteinte pour ce compte. Les envois reprennent demain.`;
}

const sameAddress = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

// Un document part à l'adresse de la fiche du client. Une autre adresse
// demande une confirmation explicite : une faute de frappe, ou un appel
// d'API détourné, n'envoie pas la facture d'un client à un inconnu
// (audit de décembre 2026, SEC-03).
function assertRecipientConfirmed(to: string, client: { email?: string | null }, body?: { confirmRecipient?: boolean } | null) {
  if (sameAddress(to, client.email) || body?.confirmRecipient === true) return;
  const known = (client.email || "").trim();
  throw new SendDocumentError(
    known
      ? `L'adresse ${to} n'est pas celle de la fiche du client (${known}). Confirme l'envoi à cette adresse.`
      : `Ce client n'a pas d'adresse sur sa fiche. Confirme l'envoi à ${to}.`,
    409,
    "RECIPIENT_NOT_CONFIRMED",
  );
}

// Contrôles sans effet, à faire avant de dater un devis ou de rendre un PDF :
// destinataire confirmé, plafond du jour non atteint. `sendDocumentEmail`
// les refait au moment de réserver l'e-mail, c'est lui qui fait foi.
export async function assertSendAllowed(
  prisma: any,
  userId: string,
  client: { email?: string | null },
  body?: { to?: string | null; confirmRecipient?: boolean } | null,
  now = new Date(),
) {
  const to = (body?.to || client.email || "").trim();
  if (to && EMAIL_RE.test(to)) assertRecipientConfirmed(to, client, body);
  const key: UsageKey = { userId, kind: "email", period: dayPeriod(now) };
  if (config.emailDailyLimit > 0 && (await usageCount(prisma, key)) >= config.emailDailyLimit) {
    await noteQuotaReached(prisma, key, config.emailDailyLimit);
    throw new SendDocumentError(emailQuotaMessage(config.emailDailyLimit), 429, "EMAIL_DAILY_LIMIT");
  }
}

type SendInput = {
  docType: "devis" | "facture";
  // `kind` et `relatedNumber` : texte propre à l'avoir (documentEmail.ts).
  doc: { id: string; number: string; amountCts: number; currency?: string | null; payment?: string | null; kind?: string | null; relatedNumber?: string | null };
  emitter: EmailIdentitySource & { defaultCurrency?: string | null };
  client: { name?: string | null; contact?: string | null; email?: string | null };
  pdf?: Buffer;
  // `confirmRecipient` : l'utilisateur a vu que l'adresse saisie n'est pas
  // celle de la fiche du client et confirme l'envoi.
  body?: { to?: string | null; subject?: string | null; message?: string | null; ccSelf?: boolean; confirmRecipient?: boolean };
  idempotencyKey: string;
  now?: Date;
  // Lien vers la page publique du document, ajouté au corps de l'email.
  publicUrl?: string | null;
  reminderLease?: { id: string; status: string; updatedAt: Date };
  // `snapshot` : contenu affiché sur la page publique, figé avec le PDF.
  publicAccess?: { tokenHash: string; snapshot?: unknown } | null;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IDEMPOTENCY_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{15,127}$/;

export function parseEmailIdempotencyKey(value: unknown): string {
  const key = typeof value === "string" ? value.trim() : "";
  if (!IDEMPOTENCY_RE.test(key)) {
    throw new SendDocumentError("L'envoi exige une clé Idempotency-Key valide (16 à 128 caractères).", 400);
  }
  return key;
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "P2002";
}

export async function sendDocumentEmail(prisma: any, userId: string, mailer: Mailer, input: SendInput) {
  const { docType, doc, emitter, client, pdf } = input;
  const to = (input.body?.to || client.email || "").trim();

  if (!to) {
    throw new SendDocumentError("Ce client n'a pas d'adresse email. Ajoute-la sur sa fiche ou saisis un destinataire.");
  }
  if (!EMAIL_RE.test(to)) {
    throw new SendDocumentError("Adresse email du destinataire invalide.");
  }
  assertRecipientConfirmed(to, client, input.body);

  const subject = (input.body?.subject || "").trim() || defaultEmailSubject(docType, doc, emitter);
  const baseText = (input.body?.message || "").trim() || defaultEmailBody(docType, doc, emitter, client);
  // Le lien public est toujours ajouté (même si l'utilisateur a édité le message)
  // pour que le client puisse consulter/accepter en ligne.
  const text = input.publicUrl
    ? `${baseText}\n\nConsulter le document en ligne : ${input.publicUrl}`
    : baseText;
  const cc = input.body?.ccSelf && emitter.email ? [emitter.email] : undefined;
  const filename = documentPdfFilename({ docType, kind: doc.kind, number: doc.number });

  // Identité commerciale : From = « Nom entreprise <documents@domaine> »,
  // Reply-To = adresse professionnelle configurée (repli sur l'email du compte).
  const identity = resolveCommercialEmailIdentity(emitter);
  const provider = mailer.provider ?? "test";
  const payloadHash = createHash("sha256").update(JSON.stringify({
    docType, docId: doc.id, to, cc, subject, text,
    from: identity.from, replyTo: identity.replyTo,
    pdf: pdf ? createHash("sha256").update(pdf).digest("hex") : null,
  })).digest("hex");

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
    provider,
    idempotencyKey: input.idempotencyKey,
    payloadHash,
    subject,
    bodyText: text,
  };

  const quotaKey: UsageKey = { userId, kind: "email", period: dayPeriod(input.now ?? new Date()) };
  let record: any;
  try {
    record = await prisma.$transaction(async (tx: any) => {
      // L'unité est prise dans la transaction qui réserve l'e-mail : un
      // rejeu de la même intention (clé déjà connue) l'annule et ne compte pas.
      if (!(await takeUsage(tx, quotaKey, config.emailDailyLimit))) throw new EmailQuotaReached();
      let publicAccessId: string | null = null;
      if (input.publicAccess) {
        const access = await tx.publicDocumentAccess.upsert({
          where: { tokenHash: input.publicAccess.tokenHash },
          create: {
            tokenHash: input.publicAccess.tokenHash,
            userId,
            docType,
            devisId: docType === "devis" ? doc.id : null,
            factureId: docType === "facture" ? doc.id : null,
            pdf: pdf ? new Uint8Array(pdf) : null,
            pdfSha256: pdf ? createHash("sha256").update(pdf).digest("hex") : null,
            pdfSizeBytes: pdf?.length ?? null,
            snapshot: (input.publicAccess.snapshot ?? undefined) as any,
          },
          update: {},
        });
        publicAccessId = access.id;
      }
      return tx.emailMessage.create({
        data: { ...baseRecord, publicAccessId, status: "queued" },
      });
    });
  } catch (error) {
    if (error instanceof EmailQuotaReached) {
      await noteQuotaReached(prisma, quotaKey, config.emailDailyLimit);
      throw new SendDocumentError(emailQuotaMessage(config.emailDailyLimit), 429, "EMAIL_DAILY_LIMIT");
    }
    if (!isUniqueViolation(error)) throw error;
    record = await prisma.emailMessage.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } },
    });
    if (!record) throw error;
    if (record.payloadHash !== payloadHash) {
      throw new SendDocumentError("Cette clé d'idempotence correspond à un autre contenu d'email.", 409);
    }
    if (record.status === "sent") {
      await recordDocumentEvent(prisma, {
        userId, docType, docId: doc.id, type: "SENT", source: "system",
        providerEventId: record.providerId ?? null,
        dedupeKey: `SENT:${record.id}`,
        metadata: { emailMessageId: record.id, toEmail: record.toEmail },
      });
      return { record, sent: true, replayed: true };
    }
    if (record.status === "sending" || record.status === "unknown") {
      return { record, sent: false, replayed: true };
    }
  }

  const claimEmail = (db: any) => db.emailMessage.updateMany({
    where: { id: record.id, status: { in: ["queued", "failed"] } },
    data: { status: "sending", attempts: { increment: 1 }, lastAttemptAt: new Date(), error: null, errorDetail: null },
  });
  // Verrouiller la réservation dans la même transaction que le passage à
  // sending. Un ancien worker ne peut plus reprendre un essai après expiration.
  const lease = input.reminderLease;
  const claim = lease ? await prisma.$transaction(async (tx: any) => {
    const owned = await tx.reminder.updateMany({ where: lease, data: { updatedAt: lease.updatedAt } });
    return owned.count === 1 ? claimEmail(tx) : { count: 0 };
  }) : await claimEmail(prisma);
  if (claim.count !== 1) {
    const current = await prisma.emailMessage.findUnique({ where: { id: record.id } });
    return { record: current ?? record, sent: current?.status === "sent", replayed: true };
  }
  record = await prisma.emailMessage.findUnique({ where: { id: record.id } }) ?? record;

  let result;
  try {
    result = await mailer.send({
      to,
      cc,
      from: identity.from,
      replyTo: identity.replyTo,
      subject,
      text,
      html: textToHtml(text, { footer: true }),
      attachments: pdf ? [{ filename, content: pdf, contentType: "application/pdf" }] : undefined,
      idempotencyKey: input.idempotencyKey,
    });
  } catch (error) {
    // L'échec de livraison est tracé (statut failed) et renvoyé comme une
    // réponse normale, pas une erreur serveur : la requête a bien abouti, seule
    // la remise a échoué. On évite ainsi qu'un proxy/LB en amont remplace le
    // corps d'une réponse 5xx par une page d'erreur générique et masque le vrai
    // motif (domaine non vérifié, délivrabilité…). L'appelant lit record.status.
    const outcome = error instanceof MailerError ? error.outcome : "unknown";
    // `error` est montré à l'utilisateur : une phrase stable, en français.
    // La réponse brute du fournisseur va dans `errorDetail`, pour le support
    // (audit de décembre 2026, MAIL-04).
    const detail = error instanceof Error ? error.message : String(error);
    record = await prisma.emailMessage.update({
      where: { id: record.id },
      data: { status: outcome, error: mailFailureMessage(error), errorDetail: detail.slice(0, 2000) },
    });
    await recordDocumentEvent(prisma, {
      userId,
      docType,
      docId: doc.id,
      type: "FAILED",
      source: "system",
      dedupeKey: `FAILED:${record.id}:${record.attempts}`,
      metadata: { emailMessageId: record.id, outcome, code: error instanceof MailerError ? error.code : "unconfirmed" },
    });
    return { record, sent: false, replayed: false };
  }

  // À partir d'ici le provider a explicitement accepté. Si la mise à jour DB
  // échoue, on laisse l'outbox en `sending` et on remonte l'erreur : un replay
  // avec la même clé ne rappellera pas le provider.
  record = await prisma.emailMessage.update({
    where: { id: record.id },
    data: { status: "sent", providerId: result.id, error: null, errorDetail: null },
  });
  await recordDocumentEvent(prisma, {
    userId,
    docType,
    docId: doc.id,
    type: "SENT",
    source: "system",
    providerEventId: result.id ?? null,
    dedupeKey: `SENT:${record.id}`,
    metadata: { emailMessageId: record.id, toEmail: record.toEmail },
  });
  return { record, sent: true, replayed: false };
}
