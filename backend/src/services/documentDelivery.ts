import { createHash } from "node:crypto";
import { config } from "../config.js";
import { derivePublicToken, hashPublicToken, publicDocumentUrl } from "../domain/publicToken.js";
import { buildPublicDocument } from "../domain/publicDocument.js";
import { SendDocumentError, sendDocumentEmail } from "../domain/sendDocument.js";
import { transitionDocumentStatus } from "../domain/statusCommands.js";
import type { Mailer } from "./mailer.js";

// Envoi d'un devis ou d'une facture par email, partagé par les routes
// /api/devis/:id/send, /api/factures/:id/send et par l'aperçu MCP
// (docs/mcp.md). L'appelant a déjà chargé le document du tenant, avec son
// client. Une livraison échouée ne fait jamais avancer le statut.

export type SendBody = { to?: string | null; subject?: string | null; message?: string | null; ccSelf?: boolean };

export class InvoiceArtifactMissingError extends Error {
  constructor() { super("L'artefact PDF émis est introuvable. Contactez le support."); }
}

type Doc = { id: string; number: string; amountCts: number; currency: string; payment: string | null; status: string; client?: any };

export async function deliverQuoteEmail(
  deps: { prisma: any; mailer: Mailer; renderPdf: (prisma: any, userId: string, devisId: string) => Promise<Buffer> },
  userId: string,
  devis: Doc,
  idempotencyKey: string,
  body?: SendBody,
) {
  const { prisma } = deps;
  const user = await prisma.user.findUnique({ where: { id: userId } });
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
    doc: { id: devis.id, number: devis.number, amountCts: devis.amountCts, currency: devis.currency, payment: devis.payment },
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
  facture: Doc & { issuedAt: Date | null },
  idempotencyKey: string,
  body?: SendBody,
) {
  const { prisma } = deps;
  if (!facture.issuedAt) {
    throw new SendDocumentError("Cette facture doit être émise explicitement avant l'envoi de l'email.", 409);
  }
  const artifact = await prisma.factureArtifact.findFirst({ where: { factureId: facture.id }, select: { pdf: true } });
  if (!artifact) throw new InvoiceArtifactMissingError();
  const pdf = Buffer.from(artifact.pdf);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const publicToken = derivePublicToken(config.publicLinkSecret, { userId, docType: "facture", docId: facture.id, idempotencyKey });

  const { record, sent } = await sendDocumentEmail(prisma, userId, deps.mailer, {
    docType: "facture",
    doc: { id: facture.id, number: facture.number, amountCts: facture.amountCts, currency: facture.currency, payment: facture.payment },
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
