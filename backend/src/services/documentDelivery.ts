import { createHash } from "node:crypto";
import { config } from "../config.js";
import { businessDay, formatDay, middayOf } from "../domain/calendar.js";
import { derivePublicToken, hashPublicToken, publicDocumentUrl } from "../domain/publicToken.js";
import { buildPublicDocument } from "../domain/publicDocument.js";
import { assertSendAllowed, SendDocumentError, sendDocumentEmail } from "../domain/sendDocument.js";
import { transitionDocumentStatus } from "../domain/statusCommands.js";
import { parseValidityMode, quoteIssueDay, quoteValidityDay } from "../domain/validity.js";
import type { Mailer } from "./mailer.js";

// Envoi d'un devis ou d'une facture par email, partagé par les routes
// /api/devis/:id/send, /api/factures/:id/send et par l'aperçu MCP
// (docs/mcp.md). L'appelant a déjà chargé le document du tenant, avec son
// client. Une livraison échouée ne fait jamais avancer le statut.

export type SendBody = { to?: string | null; subject?: string | null; message?: string | null; ccSelf?: boolean; confirmRecipient?: boolean };

export class InvoiceArtifactMissingError extends Error {
  constructor() { super("L'artefact PDF émis est introuvable. Contactez le support."); }
}

// `number` est absent d'une facture en brouillon, que l'envoi refuse.
type Doc = { id: string; number: string | null; amountCts: number; currency: string; payment: string | null; status: string; client?: any };

// Un devis refusé ou annulé est clos : l'envoyer de nouveau au client le lui
// présenterait comme une offre en cours (audit de décembre 2026, MAIL-03).
const CLOSED_QUOTE_MESSAGES: Record<string, string> = {
  REFUSED: "Ce devis a été refusé : il ne peut plus être envoyé. Duplique-le pour faire une nouvelle proposition.",
  CANCELLED: "Ce devis est annulé : il ne peut plus être envoyé. Duplique-le pour faire une nouvelle proposition.",
};

// Un devis part daté du jour de son envoi (audit de décembre 2026, MET-07).
// Un brouillon créé lundi et envoyé mercredi gardait sa date de lundi : sa
// validité courait depuis la création, et un devis « à réception » arrivait
// déjà expiré chez le client. Un brouillon dont la date est passée prend donc
// le jour de l'envoi, avant le rendu du PDF ; une date choisie dans le futur
// est conservée. Une validité personnalisée déjà dépassée bloque l'envoi.
// Un devis déjà envoyé (relance) n'est pas touché : son contenu est figé.
async function dateQuoteForSending(prisma: any, userId: string, devisId: string, now: Date) {
  const quote = await prisma.devis.findFirst({
    where: { id: devisId, userId },
    select: { status: true, date: true, issueDate: true, createdAt: true, validityMode: true, validityDate: true },
  });
  if (!quote || quote.status !== "DRAFT") return;
  const today = businessDay(now);
  const chosen = quoteIssueDay(quote, now);
  const sendDay = chosen < today ? today : chosen;
  if (parseValidityMode(quote.validityMode) === "CUSTOM") {
    const lastDay = quoteValidityDay(quote, now);
    if (!lastDay) throw new SendDocumentError("Choisis la date de validité du devis avant de l'envoyer.");
    if (lastDay < sendDay) {
      throw new SendDocumentError(`La validité du devis (${formatDay(lastDay)}) est déjà dépassée. Corrige-la avant de l'envoyer.`);
    }
  }
  if (quote.date !== sendDay) {
    await prisma.devis.updateMany({
      where: { id: devisId, userId, status: "DRAFT" },
      data: { date: sendDay, issueDate: middayOf(sendDay) },
    });
  }
}

export async function deliverQuoteEmail(
  deps: { prisma: any; mailer: Mailer; renderPdf: (prisma: any, userId: string, devisId: string) => Promise<Buffer> },
  userId: string,
  devis: Doc,
  idempotencyKey: string,
  body?: SendBody,
) {
  const { prisma } = deps;
  // Statut relu en base : l'appelant a pu charger le devis avant un refus.
  const current = await prisma.devis.findFirst({ where: { id: devis.id, userId }, select: { status: true } });
  const closed = CLOSED_QUOTE_MESSAGES[current?.status ?? devis.status];
  if (closed) throw new SendDocumentError(closed, 409);
  // Avant de dater le devis et de rendre son PDF : un envoi refusé ne laisse
  // aucune trace sur le document.
  await assertSendAllowed(prisma, userId, devis.client ?? {}, body);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  await dateQuoteForSending(prisma, userId, devis.id, new Date());
  // Peut lever PdfServiceError : à l'appelant de la traduire.
  const pdf = await deps.renderPdf(prisma, userId, devis.id);

  // Token déterministe par intention d'envoi : un retry conserve le même
  // lien, un nouvel envoi ajoute un accès sans invalider les précédents.
  const publicToken = derivePublicToken(config.publicLinkSecret, { userId, docType: "devis", docId: devis.id, idempotencyKey });
  const accepted = await prisma.devisAcceptance.findUnique({ where: { devisId: devis.id }, select: { devisId: true } });

  // Contenu de la page publique, figé au même instant que le PDF : le client
  // voit en ligne exactement ce qu'il a reçu, même si le devis est rouvert
  // plus tard (son lien est alors désactivé).
  const frozen = await prisma.devis.findFirst({
    where: { id: devis.id, userId },
    include: { client: true, lines: { orderBy: { id: "asc" } } },
  });
  const snapshot = frozen ? buildPublicDocument({ docType: "devis", doc: frozen, user }) : undefined;

  const { record, sent } = await sendDocumentEmail(prisma, userId, deps.mailer, {
    docType: "devis",
    doc: { id: devis.id, number: devis.number ?? "", amountCts: devis.amountCts, currency: devis.currency, payment: devis.payment },
    emitter: user ?? {},
    client: devis.client ?? {},
    pdf,
    publicUrl: publicDocumentUrl(config.frontendUrl, publicToken),
    publicAccess: { tokenHash: hashPublicToken(publicToken), snapshot },
    idempotencyKey,
    body,
  });

  // Le lien versionné possède déjà son PDF exact. L'artefact global reste
  // la dernière version partagée pour les anciens liens ; on ne le met à
  // jour qu'après un succès/replay confirmé et jamais après un conflit de
  // clé. Une version acceptée demeure strictement inchangée.
  if (sent && !accepted) {
    const artifactSha = createHash("sha256").update(pdf).digest("hex");
    await prisma.devisArtifact.upsert({
      where: { devisId: devis.id },
      create: { devisId: devis.id, pdf: new Uint8Array(pdf), sha256: artifactSha, sizeBytes: pdf.length },
      update: { pdf: new Uint8Array(pdf), sha256: artifactSha, sizeBytes: pdf.length },
    });
  }

  // Livraison échouée : on ne fait pas avancer le statut (record.status =
  // "failed", record.error décrit le motif).
  const transitioned = sent && devis.status === "DRAFT";
  if (transitioned) {
    await transitionDocumentStatus(prisma, { userId, kind: "devis", id: devis.id, to: "SENT", source: "system" });
  }
  return { record, sent, transitioned };
}

export async function deliverInvoiceEmail(
  deps: { prisma: any; mailer: Mailer },
  userId: string,
  facture: Doc & { issuedAt: Date | null; kind?: string | null; relatedFactureId?: string | null },
  idempotencyKey: string,
  body?: SendBody,
) {
  const { prisma } = deps;
  if (!facture.issuedAt) {
    throw new SendDocumentError("Cette facture doit être émise explicitement avant l'envoi de l'email.", 409);
  }
  await assertSendAllowed(prisma, userId, facture.client ?? {}, body);
  const artifact = await prisma.factureArtifact.findFirst({ where: { factureId: facture.id }, select: { pdf: true } });
  if (!artifact) throw new InvoiceArtifactMissingError();
  const pdf = Buffer.from(artifact.pdf);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const publicToken = derivePublicToken(config.publicLinkSecret, { userId, docType: "facture", docId: facture.id, idempotencyKey });
  // Un avoir nomme la facture qu'il corrige dans son e-mail.
  const related = facture.kind === "CREDIT_NOTE" && facture.relatedFactureId
    ? await prisma.facture.findFirst({ where: { id: facture.relatedFactureId, userId }, select: { number: true } })
    : null;

  const { record, sent } = await sendDocumentEmail(prisma, userId, deps.mailer, {
    docType: "facture",
    doc: {
      id: facture.id, number: facture.number ?? "", amountCts: facture.amountCts, currency: facture.currency, payment: facture.payment,
      kind: facture.kind ?? null, relatedNumber: related?.number ?? null,
    },
    emitter: user ?? {},
    client: facture.client ?? {},
    pdf,
    publicUrl: publicDocumentUrl(config.frontendUrl, publicToken),
    publicAccess: { tokenHash: hashPublicToken(publicToken) },
    idempotencyKey,
    body,
  });

  // Livraison échouée : la facture est déjà émise (artifact figé) mais on ne
  // la fait pas passer à SENT.
  const transitioned = sent && facture.status === "ISSUED";
  if (transitioned) {
    await transitionDocumentStatus(prisma, { userId, kind: "facture", id: facture.id, to: "SENT", source: "system" });
  }
  return { record, sent, transitioned };
}
