import type { FastifyPluginAsync } from "fastify";
import { createHash } from "node:crypto";
import rateLimit from "@fastify/rate-limit";
import { buildPublicDocument } from "../domain/publicDocument.js";
import { isQuoteExpired } from "../domain/validity.js";
import { recordDocumentEvent } from "../domain/documentEvents.js";
import { hashPublicToken } from "../domain/publicToken.js";
import { generateDocumentPdf, PdfServiceError } from "../services/pdfService.js";
import { assertStatusTransition, type DocStatusValue } from "../domain/status.js";
import { ConcurrentDocumentUpdateError } from "../domain/statusCommands.js";
import { notifyQuoteAccepted } from "../domain/acceptanceEmails.js";
import { createMailer, type Mailer } from "../services/mailer.js";
import { config } from "../config.js";
import { inlinePdfDisposition } from "../domain/documentFile.js";

// Routes publiques d'un document (page client sans compte). Autorisation :
// UNIQUEMENT le token public (aléatoire, non énumérable). Jamais l'auth de
// session — ces routes sont exemptées du hook d'auth (cf. app.ts).
//
// Risques traités :
// - énumération / brute force : token 256 bits + rate limiting.
// - lien réutilisé : le token reste valide (consultation ok) ; l'acceptation est
//   idempotente et l'expiration bloque une acceptation tardive.
// - document supprimé : token introuvable -> 404.
// - devis annulé / expiré : consultable mais non acceptable (410 sur accept).
// - accès concurrent / double clic : acceptation idempotente (contrainte unique).
// - spam sur /accept : rate limiting dédié.

const ACCEPT_BODY_SCHEMA = {
  type: "object",
  required: ["signerName", "accept"],
  additionalProperties: false,
  properties: {
    signerName: { type: "string", minLength: 2, maxLength: 120 },
    accept: { const: true },
  },
};

type DevisRecord = any;
type FactureRecord = any;

// Rendu PDF injectable (tests) ; par défaut, le pipeline serveur existant.
export type PublicPdfRenderer = (
  prisma: any,
  args: { userId: string; docType: "devis" | "facture"; docId: string },
) => Promise<{ buffer: Buffer; filename: string }>;

const defaultRenderer: PublicPdfRenderer = (prisma, args) => generateDocumentPdf(prisma, args);

const devisInclude = { client: true, lines: { orderBy: { id: "asc" as const } }, acceptance: true, artifact: true };
const factureInclude = { client: true, lines: { orderBy: { id: "asc" as const } } };

const REVOKED_LINK_MESSAGE = "Ce lien n'est plus valable : le document a été modifié. L'entreprise vous en enverra un nouveau.";

// Contenu figé d'un lien, s'il existe et correspond bien au type attendu.
function publicSnapshot(value: unknown, docType: "devis" | "facture"): Record<string, any> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const snapshot = value as Record<string, any>;
  return snapshot.docType === docType && Array.isArray(snapshot.lines) ? snapshot : null;
}

// Un lien figé porte sa propre date de fin de validité ; sinon elle se calcule
// depuis le devis.
function quoteExpired(devis: DevisRecord, frozen: Record<string, any> | null, now: Date = new Date()): boolean {
  if (frozen) {
    const expiry = frozen.validityDate ? new Date(frozen.validityDate) : null;
    return Boolean(expiry && Number.isFinite(expiry.getTime()) && now.getTime() > expiry.getTime());
  }
  return isQuoteExpired(devis, now);
}

function clientIp(request: any): string | null {
  return typeof request.ip === "string" ? request.ip : null;
}

export function makePublicRoutes(
  renderPdf: PublicPdfRenderer = defaultRenderer,
  mailer: Mailer = createMailer(),
): FastifyPluginAsync {
  return async (app) => {
  await app.register(rateLimit, {
    max: 60,
    timeWindow: "1 minute",
    keyGenerator: (request) => request.ip,
  });

  // Recherche par HASH du token (le clair n'est jamais en base). Une seule
  // lecture d'accès suffit, y compris pour les PDF potentiellement volumineux.
  async function resolveDocument(token: string, includePdf = false): Promise<{
    devis: DevisRecord | null;
    facture: FactureRecord | null;
    // Lien désactivé parce que le devis a été rouvert ou modifié.
    revoked?: boolean;
  }> {
    const tokenHash = hashPublicToken(token);
    const access = await app.prisma.publicDocumentAccess.findUnique({
      where: { tokenHash },
      select: {
        id: true, userId: true, docType: true, devisId: true, factureId: true,
        expiresAt: true, revokedAt: true, snapshot: true,
        ...(includePdf ? { pdf: true, pdfSha256: true, pdfSizeBytes: true } : {}),
      },
    });
    const now = new Date();
    if (access) {
      if (access.revokedAt) return { devis: null, facture: null, revoked: true };
      if (access.expiresAt && access.expiresAt <= now) return { devis: null, facture: null };
      await app.prisma.publicDocumentAccess.update({ where: { id: access.id }, data: { lastUsedAt: now } });
      if (access.docType === "devis" && access.devisId && !access.factureId) {
        const doc = await app.prisma.devis.findFirst({ where: { id: access.devisId, userId: access.userId }, include: devisInclude });
        return { devis: doc ? { ...doc, _publicAccess: access } : null, facture: null };
      }
      if (access.docType === "facture" && access.factureId && !access.devisId) {
        const doc = await app.prisma.facture.findFirst({ where: { id: access.factureId, userId: access.userId }, include: factureInclude });
        return { devis: null, facture: doc ? { ...doc, _publicAccess: access } : null };
      }
      // Défense en profondeur contre une ligne incohérente créée hors Prisma.
      return { devis: null, facture: null };
    }

    // Compatibilité des liens créés avant la table versionnée.
    const devis = await app.prisma.devis.findFirst({ where: { publicTokenHash: tokenHash }, include: devisInclude });
    if (devis) return { devis, facture: null };
    const facture = await app.prisma.facture.findFirst({ where: { publicTokenHash: tokenHash }, include: factureInclude });
    return { devis: null, facture };
  }

  // --- Consultation ---
  app.get<{ Params: { token: string } }>("/documents/:token", async (request, reply) => {
    const { token } = request.params;
    const { devis, facture, revoked } = await resolveDocument(token);
    if (revoked) return reply.code(410).send({ error: REVOKED_LINK_MESSAGE, code: "LINK_REVOKED" });
    if (!devis && !facture) return reply.code(404).send({ error: "Document introuvable." });

    const docType = devis ? "devis" : "facture";
    const doc = devis ?? facture;
    const user = await app.prisma.user.findUnique({ where: { id: doc.userId } });

    // VIEWED : événement métier UNIQUE (dedupeKey par document, pas par jour) ->
    // le journal reste lisible (une seule consultation). Les consultations
    // répétées sont mesurées à part, hors journal (compteurs firstViewedAt/
    // lastViewedAt/viewCount).
    const now = new Date();
    await recordDocumentEvent(app.prisma, {
      userId: doc.userId,
      docType,
      docId: doc.id,
      type: "VIEWED",
      source: "public",
      dedupeKey: `VIEWED:${doc.id}`,
      occurredAt: now,
    });
    const viewData = {
      viewCount: { increment: 1 },
      lastViewedAt: now,
      ...(doc.firstViewedAt ? {} : { firstViewedAt: now }),
    };
    if (devis) {
      await app.prisma.devis.update({ where: { id: doc.id }, data: viewData });
    } else {
      await app.prisma.facture.update({ where: { id: doc.id }, data: viewData });
    }

    const acceptance = devis?.acceptance ?? null;
    // Contenu figé à l'envoi quand le lien en porte un : la page ne lit alors
    // jamais les lignes en direct. Les liens créés avant ce mécanisme gardent
    // l'ancien comportement.
    const frozen = publicSnapshot(doc._publicAccess?.snapshot, docType);
    const payload = frozen
      ? { ...frozen, accepted: acceptance ? { at: acceptance.acceptedAt.toISOString(), signerName: acceptance.signerName ?? null } : null }
      : buildPublicDocument({
          docType,
          doc,
          user,
          acceptedAt: acceptance?.acceptedAt ?? null,
          signerName: acceptance?.signerName ?? null,
        });

    const expired = devis ? quoteExpired(devis, frozen) : false;
    const acceptable =
      docType === "devis" &&
      !acceptance &&
      !expired &&
      ["DRAFT", "SENT"].includes(doc.status);

    return { ...payload, expired, acceptable };
  });

  // --- PDF officiel (une seule source de vérité : artefact figé si disponible) ---
  app.get<{ Params: { token: string } }>("/documents/:token/pdf", async (request, reply) => {
    const { token } = request.params;
    const { devis, facture, revoked } = await resolveDocument(token, true);
    if (revoked) return reply.code(410).send({ error: REVOKED_LINK_MESSAGE, code: "LINK_REVOKED" });
    if (!devis && !facture) return reply.code(404).send({ error: "Document introuvable." });

    const doc = devis ?? facture;
    const docType = devis ? "devis" : "facture";

    // Une seule source de vérité : l'artefact figé au partage (devis) ou à
    // l'émission (facture). On ne re-rend jamais si l'artefact existe.
    // Le client qui enregistre le PDF reçoit un fichier à son nom
    // (« Facture F-2026-0042.pdf »), pas le jeton du lien.
    const disposition = inlinePdfDisposition({ docType, kind: facture?.kind, number: doc!.number });
    const frozen = (pdf: Uint8Array) => reply
      .header("Content-Type", "application/pdf")
      .header("Content-Disposition", disposition)
      .send(Buffer.from(pdf));
    if (devis?._publicAccess?.pdf) return frozen(devis._publicAccess.pdf);
    if (facture?._publicAccess?.pdf) return frozen(facture._publicAccess.pdf);
    if (devis?.artifact) return frozen(devis.artifact.pdf);
    if (facture) {
      const artifact = await app.prisma.factureArtifact.findFirst({ where: { factureId: facture.id }, select: { pdf: true } });
      if (artifact) return frozen(artifact.pdf);
    }

    try {
      const { buffer, filename } = await renderPdf(app.prisma, { userId: doc.userId, docType, docId: doc.id });
      return reply
        .header("Content-Type", "application/pdf")
        .header("Content-Disposition", `inline; filename="${filename}"`)
        .send(buffer);
    } catch (error) {
      if (error instanceof PdfServiceError) return reply.code(502).send({ error: "PDF momentanément indisponible." });
      throw error;
    }
  });

  // --- Acceptation d'un devis ---
  app.post<{ Params: { token: string }; Body: { signerName: string; accept: true } }>(
    "/documents/:token/accept",
    { schema: { body: ACCEPT_BODY_SCHEMA }, config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const { token } = request.params;
      const { devis, revoked } = await resolveDocument(token, true);
      if (revoked) return reply.code(410).send({ error: REVOKED_LINK_MESSAGE, code: "LINK_REVOKED" });
      if (!devis) return reply.code(404).send({ error: "Devis introuvable." });

      // Idempotence : déjà accepté -> on renvoie l'acceptation existante.
      if (devis.acceptance) {
        return reply.code(200).send({ accepted: true, at: devis.acceptance.acceptedAt.toISOString(), signerName: devis.acceptance.signerName, alreadyAccepted: true });
      }

      if (devis.status === "CANCELLED" || devis.status === "REFUSED") {
        return reply.code(409).send({ error: "Ce devis n'est plus disponible." });
      }
      if (quoteExpired(devis, publicSnapshot(devis._publicAccess?.snapshot, "devis"))) {
        return reply.code(410).send({ error: "Ce devis a expiré. Contactez l'entreprise pour un nouveau devis." });
      }

      // La version acceptée = l'artefact public figé au partage (ce que le client
      // a réellement vu). S'il manque (devis jamais partagé publiquement), on le
      // fige maintenant. L'acceptation référence son hash — pas de duplication.
      let artifact = devis._publicAccess?.pdf && devis._publicAccess?.pdfSha256
        ? {
            pdf: devis._publicAccess.pdf,
            sha256: devis._publicAccess.pdfSha256,
            sizeBytes: devis._publicAccess.pdfSizeBytes ?? Buffer.from(devis._publicAccess.pdf).length,
          }
        : devis.artifact;
      if (!artifact) {
        try {
          const rendered = await renderPdf(app.prisma, { userId: devis.userId, docType: "devis", docId: devis.id });
          const sha = createHash("sha256").update(rendered.buffer).digest("hex");
          artifact = await app.prisma.devisArtifact.upsert({
            where: { devisId: devis.id },
            create: { devisId: devis.id, pdf: new Uint8Array(rendered.buffer), sha256: sha, sizeBytes: rendered.buffer.length },
            update: { pdf: new Uint8Array(rendered.buffer), sha256: sha, sizeBytes: rendered.buffer.length },
          });
        } catch (error) {
          if (error instanceof PdfServiceError) return reply.code(502).send({ error: "Acceptation impossible : PDF indisponible. Réessaie." });
          throw error;
        }
      }

      const signerName = request.body.signerName.trim();
      const acceptedAt = new Date();

      try {
        assertStatusTransition("devis", devis.status as DocStatusValue, "ACCEPTED");
        await app.prisma.$transaction(async (tx: any) => {
          await tx.devisAcceptance.create({
            data: {
              devisId: devis.id,
              signerName,
              acceptedAt,
              ip: clientIp(request),
              userAgent: typeof request.headers["user-agent"] === "string" ? request.headers["user-agent"].slice(0, 400) : null,
              sha256: artifact.sha256,
            },
          });
          const changed = await tx.devis.updateMany({
            where: { id: devis.id, userId: devis.userId, status: devis.status, version: devis.version },
            data: { status: "ACCEPTED", version: { increment: 1 } },
          });
          if (changed.count !== 1) throw new ConcurrentDocumentUpdateError();
          await tx.documentEvent.create({
            data: {
              userId: devis.userId,
              docType: "devis",
              devisId: devis.id,
              type: "ACCEPTED",
              source: "public",
              dedupeKey: `ACCEPTED:${devis.id}`,
              metadata: { signerName },
              occurredAt: acceptedAt,
            },
          });
        });
      } catch (error) {
        // Course concurrente : une acceptation a été créée entre-temps.
        if ((error as { code?: string })?.code === "P2002") {
          const existing = await app.prisma.devisAcceptance.findUnique({ where: { devisId: devis.id } });
          return reply.code(200).send({ accepted: true, at: existing?.acceptedAt.toISOString(), signerName: existing?.signerName, alreadyAccepted: true });
        }
        if (error instanceof ConcurrentDocumentUpdateError) {
          return reply.code(409).send({ error: error.message });
        }
        throw error;
      }

      // Le prestataire est prévenu et le client reçoit sa confirmation avec le
      // PDF accepté. L'acceptation est acquise : ces envois partent sans faire
      // attendre le client, et leur échec ne lui est jamais renvoyé.
      void notifyQuoteAccepted(
        { prisma: app.prisma, mailer, frontendUrl: config.frontendUrl },
        {
          devisId: devis.id,
          userId: devis.userId,
          signerName,
          acceptedAt,
          pdf: artifact.pdf ? Buffer.from(artifact.pdf) : null,
          publicAccessId: devis._publicAccess?.id ?? null,
        },
      ).catch((error) => {
        request.log.warn({ err: (error as Error)?.name }, "Notification d'acceptation non envoyée");
      });

      return reply.code(200).send({ accepted: true, at: acceptedAt.toISOString(), signerName });
    },
  );
  };
}

export const publicRoutes = makePublicRoutes();
