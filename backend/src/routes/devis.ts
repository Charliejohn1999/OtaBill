import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";
import { createMailer, type Mailer } from "../services/mailer.js";
import { parseEmailIdempotencyKey, sendDocumentEmail, SendDocumentError, sendErrorBody } from "../domain/sendDocument.js";
import { serializeDevis, serializeFacture, serializeEmail } from "../utils/serialization.js";
import { createWithDocumentNumber, DocumentNumberCollisionError, uniqueConstraintFields } from "../utils/documentNumbers.js";
import { recordDocumentEvent, serializeTimeline } from "../domain/documentEvents.js";
import { derivePublicToken, hashPublicToken, publicDocumentUrl } from "../domain/publicToken.js";
import { config } from "../config.js";
import { createHash } from "node:crypto";
import { acceptedStatusInputs, InvalidStatusTransitionError, parseStatus, statusLabel } from "../domain/status.js";
import { ConcurrentDocumentUpdateError, transitionDocumentStatus, transitionManyDocumentStatuses } from "../domain/statusCommands.js";
import { parseValidityMode, VALIDITY_MODES } from "../domain/validity.js";
import { quoteDeleteRefusal, quoteEditRefusal, QuoteLifecycleError, reopenSentQuote, revokeQuoteLinks } from "../domain/quoteLifecycle.js";
import { resolveDocumentLines as resolveLinesAndTotal } from "../domain/draftDocuments.js";
import { deliverQuoteEmail } from "../services/documentDelivery.js";
import { deliverySelection } from "../domain/deliveryIssue.js";
import { assignVatRates, computeVatTotals } from "../domain/vat.js";
import { TEXT_LIMITS } from "../domain/limits.js";
import { documentPdfSettingsSchema, lineInputSchema, previewClientSchema, previewLineSchema, previewSettingsSchema } from "../utils/inputSchemas.js";
import { packFor } from "../countries/index.js";
import { generateDocumentPdf, generateDocumentPdfPreview, PdfDocumentNotFoundError, PdfServiceError, type PdfPreviewInput } from "../services/pdfService.js";
import { DOCUMENT_CURRENCIES, normalizeDocumentCurrency } from "../domain/currency.js";
import { businessDay, middayOf, parseDateOnly, type DateOnly } from "../domain/calendar.js";
import { formatDocumentDate } from "../domain/documentDate.js";
import { DEFAULT_DUE_MODE, resolveDue } from "../domain/dueTerms.js";
import { cursorWhere, decodeCursor, InvalidCursorError, pageDirection, pageQuerySchema, pageResult, type PageQuery } from "../utils/pagination.js";
import {
  AttachmentIntegrityError,
  AttachmentNotFoundError,
  AttachmentQuotaError,
  AttachmentValidationError,
  createAttachmentStorage,
  type AttachmentStorage,
  validateAttachmentUpload,
} from "../services/attachmentStorage.js";

type IdParams = { id: string };

type LineInput = {
  label: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  vatRateCode?: string | null;
  unit?: string | null;
};

type DevisBody = {
  version?: number;
  status: string;
  amount: number;
  date?: string | null;
  payment?: string | null;
  legal?: string | null;
  clientReference?: string | null;
  subtitle?: string | null;
  showSubtitle?: boolean;
  validityMode?: string | null;
  validityDate?: string | null;
  clientId: string;
  // Devise du brouillon. Absente : celle du compte à la création, inchangée
  // à l'enregistrement.
  currency?: string | null;
  lines: LineInput[];
  pdfSettings?: any;
};

const VALID_DEVIS_STATUSES = acceptedStatusInputs("devis");

// Jour d'un devis : celui choisi dans l'éditeur, sinon aujourd'hui (heure
// suisse). Stocké en ISO dans `date` ; `issueDate` en est l'instant (midi).
function quoteDayOf(value: string | null | undefined, now: Date = new Date()): DateOnly {
  return parseDateOnly(value) ?? businessDay(now);
}

function convertedDue(anchor: Date) {
  const due = resolveDue(DEFAULT_DUE_MODE, anchor);
  return { dueMode: due.dueMode, dueDays: due.dueDays, dueDate: due.dueDate, due: due.due };
}

function validateValidity(body: DevisBody): string | null {
  const mode = parseValidityMode(body.validityMode);
  if (mode !== "CUSTOM") return null;
  const issueDate = quoteDayOf(body.date);
  const validityDate = parseDateOnly(body.validityDate);
  if (!validityDate) return "Choisis une date de validité personnalisée.";
  if (issueDate && validityDate < issueDate) {
    return "La date de validité ne peut pas être antérieure à la date d'émission du devis.";
  }
  return null;
}

function normalizedCustomValidityDate(body: DevisBody) {
  if (parseValidityMode(body.validityMode) !== "CUSTOM") return null;
  const day = parseDateOnly(body.validityDate);
  return day ? middayOf(day) : null;
}

const devisBodySchema = {
  type: "object",
  required: ["status", "amount", "clientId", "lines"],
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: VALID_DEVIS_STATUSES },
    version: { type: "integer", minimum: 0 },
    amount: { type: "number", minimum: 0 },
    date: { type: ["string", "null"], maxLength: TEXT_LIMITS.dateText },
    payment: { type: ["string", "null"], maxLength: TEXT_LIMITS.paymentTerms },
    legal: { type: ["string", "null"], maxLength: TEXT_LIMITS.legalMentions },
    clientReference: { type: ["string", "null"], maxLength: TEXT_LIMITS.clientReference },
    subtitle: { type: ["string", "null"], maxLength: TEXT_LIMITS.subtitle },
    showSubtitle: { type: "boolean" },
    validityMode: { type: ["string", "null"], enum: [...VALIDITY_MODES, null] },
    validityDate: { type: ["string", "null"], maxLength: TEXT_LIMITS.dateText },
    clientId: { type: "string", minLength: 1, maxLength: TEXT_LIMITS.id },
    currency: { type: ["string", "null"], enum: [...DOCUMENT_CURRENCIES, null] },
    lines: { type: "array", items: lineInputSchema, minItems: 1, maxItems: 100 },
    pdfSettings: documentPdfSettingsSchema,
  },
};

const pdfPreviewBodySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    number: { type: ["string", "null"], maxLength: TEXT_LIMITS.documentNumber },
    currency: { type: ["string", "null"], enum: ["CHF", "EUR", "USD", "GBP", null] },
    date: { type: ["string", "null"], maxLength: TEXT_LIMITS.dateText },
    payment: { type: ["string", "null"], maxLength: TEXT_LIMITS.paymentTerms },
    legal: { type: ["string", "null"], maxLength: TEXT_LIMITS.legalMentions },
    clientReference: { type: ["string", "null"], maxLength: TEXT_LIMITS.clientReference },
    subtitle: { type: ["string", "null"], maxLength: TEXT_LIMITS.subtitle },
    showSubtitle: { type: "boolean" },
    validityMode: { type: ["string", "null"], maxLength: TEXT_LIMITS.shortCode },
    validityDate: { type: ["string", "null"], maxLength: TEXT_LIMITS.dateText },
    amount: { type: "number" },
    theme: { type: "string", maxLength: TEXT_LIMITS.shortCode },
    client: previewClientSchema,
    lines: { type: "array", items: previewLineSchema, maxItems: 100 },
    settings: previewSettingsSchema,
  },
};

const includeRelations = {
  client: true,
  lines: { orderBy: { id: "asc" as const } },
  // Facture née du devis : « déjà facturé » ne dépend plus des factures que
  // l'interface a chargées (audit de décembre 2026, FE-01).
  facture: { select: { id: true, number: true, status: true } },
  ...deliverySelection,
  attachments: {
    select: { id: true, filename: true, mimeType: true, size: true, sha256: true, createdAt: true },
    orderBy: { createdAt: "asc" as const },
  },
};

const devisPageQuerySchema = {
  ...pageQuerySchema,
  properties: { ...pageQuerySchema.properties, uninvoiced: { type: "boolean" } },
} as const;

const ATTACHMENT_BODY_LIMIT = Math.ceil(config.attachmentMaxFileBytes * 4 / 3) + 1024 * 1024;
const INLINE_ATTACHMENT_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const attachmentBodySchema = {
  type: "object",
  required: ["filename", "mimeType", "data"],
  additionalProperties: false,
  properties: {
    filename: { type: "string", minLength: 1, maxLength: 255 },
    mimeType: { type: "string", minLength: 1, maxLength: 150 },
    data: { type: "string", minLength: 1 },
  },
};

type SendBody = { to?: string | null; subject?: string | null; message?: string | null; ccSelf?: boolean; confirmRecipient?: boolean };

const sendBodySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    to: { type: ["string", "null"], maxLength: 200 },
    subject: { type: ["string", "null"], maxLength: 300 },
    message: { type: ["string", "null"], maxLength: 10000 },
    ccSelf: { type: "boolean" },
    confirmRecipient: { type: "boolean" },
  },
};

type RenderDevisPdf = (prisma: any, userId: string, devisId: string) => Promise<Buffer>;

export function makeDevisRoutes(
  mailer: Mailer = createMailer(),
  renderPdfFor?: RenderDevisPdf,
  attachmentStorage: AttachmentStorage = createAttachmentStorage(config.attachmentStorageBackend),
): FastifyPluginAsync {
  const renderFor: RenderDevisPdf = renderPdfFor ?? (async (prisma, userId, devisId) =>
    (await generateDocumentPdf(prisma, { userId, docType: "devis", docId: devisId })).buffer);
  return async (app) => {
  // `uninvoiced=true` : seulement les devis sans facture (source d'une
  // conversion), quel que soit leur rang dans la liste.
  app.get<{ Querystring: PageQuery & { uninvoiced?: boolean } }>("/page", { schema: { querystring: devisPageQuerySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const limit = request.query.limit ?? 50;
    const direction = pageDirection(request.query.sort);
    try {
      const cursor = decodeCursor(request.query.cursor, direction);
      const search = request.query.search?.trim();
      const parsedStatus = request.query.status ? parseStatus("devis", request.query.status) : null;
      if (request.query.status && !parsedStatus) return reply.code(400).send({ error: "Statut de devis invalide." });
      const rows = await app.prisma.devis.findMany({
        where: {
          userId,
          ...cursorWhere(cursor, direction),
          ...(request.query.clientId ? { clientId: request.query.clientId } : {}),
          ...(parsedStatus ? { status: parsedStatus } : {}),
          ...(request.query.uninvoiced ? { facture: null } : {}),
          ...(search ? { AND: [{ OR: [
            { number: { contains: search, mode: "insensitive" } },
            { client: { name: { contains: search, mode: "insensitive" } } },
          ] }] } : {}),
        },
        include: includeRelations,
        orderBy: [{ createdAt: direction }, { id: direction }],
        take: limit + 1,
      });
      return pageResult(rows, limit, direction, serializeDevis);
    } catch (error) {
      if (error instanceof InvalidCursorError) return reply.code(400).send({ error: error.message });
      throw error;
    }
  });

  app.get("/", async (request) => {
    const { userId } = request.user;
    const devis = await app.prisma.devis.findMany({
      where: { userId },
      include: includeRelations,
      orderBy: { createdAt: "desc" },
    });
    return devis.map(serializeDevis);
  });

  app.post("/", { schema: { body: devisBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as DevisBody;

    const validityError = validateValidity(body);
    if (validityError) return reply.code(400).send({ error: validityError });

    const client = await app.prisma.client.findFirst({ where: { id: body.clientId, userId } });
    if (!client) return reply.code(400).send({ error: "Client not found" });

    const { lines, totals, currency } = await resolveLinesAndTotal(app.prisma, userId, body.lines);
    const amountCts = totals.totalCts;

    if (amountCts <= 0) {
      return reply.code(400).send({ error: "Le montant du devis doit être strictement positif." });
    }

    try {
      const devis = await createWithDocumentNumber({
        prisma: app.prisma,
        userId,
        prefix: "D",
        log: request.log,
        create: (tx, number) => tx.devis.create({
          data: {
            number,
            // Comme une facture, un devis naît toujours brouillon. Une
            // acceptation/refus envoyé dans le payload ne contourne pas la
            // machine d'état ni son journal.
            status: "DRAFT",
            amountCts,
            currency: body.currency ? normalizeDocumentCurrency(body.currency) : currency,
            // Jour du devis : base unique de la validité (validity.ts), pour
            // le PDF, la page publique et les listes. Il est remplacé par le
            // jour de l'envoi s'il est passé (documentDelivery.ts).
            date: quoteDayOf(body.date),
            issueDate: middayOf(quoteDayOf(body.date)),
            payment: body.payment,
            legal: body.legal,
            clientReference: body.clientReference?.trim() || null,
            subtitle: body.subtitle ?? null,
            showSubtitle: body.showSubtitle ?? true,
            validityMode: parseValidityMode(body.validityMode),
            validityDate: normalizedCustomValidityDate(body),
            clientId: body.clientId,
            userId,
            pdfSettings: body.pdfSettings ?? null,
            lines: { create: lines },
          },
          include: includeRelations,
        }),
      });
      await recordDocumentEvent(app.prisma, { userId, docType: "devis", docId: devis.id, type: "CREATED", source: "system" });
      return created(reply, serializeDevis(devis));
    } catch (error) {
      if (error instanceof DocumentNumberCollisionError) {
        return reply.code(409).send({ error: "Impossible d’enregistrer le devis. Un numéro existe déjà, réessaie." });
      }
      return prismaError(reply, error, {
        log: request.log,
        uniqueMessage: "Impossible d’enregistrer le devis. Un numéro existe déjà, réessaie.",
      });
    }
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const { userId } = request.user;
    const devis = await app.prisma.devis.findFirst({
      where: { id: request.params.id, userId },
      include: includeRelations,
    });
    return devis ? serializeDevis(devis) : notFound(reply, "Devis");
  });

  app.get<{ Params: IdParams; Querystring: { theme?: string } }>("/:id/pdf", async (request, reply) => {
    const { userId } = request.user;
    try {
      const { buffer, filename } = await generateDocumentPdf(app.prisma, {
        userId,
        docType: "devis",
        docId: request.params.id,
        theme: request.query.theme,
      });
      return reply
        .header("Content-Type", "application/pdf")
        .header("Content-Disposition", `inline; filename="${filename}"`)
        .send(buffer);
    } catch (error) {
      if (error instanceof PdfDocumentNotFoundError) return notFound(reply, "Devis");
      if (error instanceof PdfServiceError) {
        request.log.error({ err: error }, "Échec de génération du PDF (devis)");
        return reply.code(502).send({ error: "Génération du PDF indisponible. Réessaie plus tard." });
      }
      return prismaError(reply, error);
    }
  });

  app.post("/preview-pdf", { schema: { body: pdfPreviewBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const input = request.body as PdfPreviewInput;
    const validityError = validateValidity({
      status: "brouillon",
      amount: input.amount ?? 0,
      clientId: "preview",
      lines: [],
      date: input.date,
      validityMode: input.validityMode,
      validityDate: input.validityDate,
    });
    if (validityError) return reply.code(400).send({ error: validityError });

    try {
      const { buffer, filename } = await generateDocumentPdfPreview(app.prisma, {
        userId,
        docType: "devis",
        input,
      });
      return reply
        .header("Content-Type", "application/pdf")
        .header("Content-Disposition", `inline; filename="${filename}"`)
        .send(buffer);
    } catch (error) {
      if (error instanceof PdfServiceError) {
        request.log.error({ err: error }, "Échec de l'aperçu PDF (devis)");
        return reply.code(502).send({ error: "Aperçu PDF indisponible. Réessaie plus tard." });
      }
      return prismaError(reply, error);
    }
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: devisBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as DevisBody;
    const validityError = validateValidity(body);
    if (validityError) return reply.code(400).send({ error: validityError });

    const { lines, totals } = await resolveLinesAndTotal(app.prisma, userId, body.lines);
    const amountCts = totals.totalCts;

    if (amountCts <= 0) {
      return reply.code(400).send({ error: "Le montant du devis doit être strictement positif." });
    }

    try {
      const existing = await app.prisma.devis.findFirst({
        where: { id: request.params.id, userId },
        include: { acceptance: { select: { devisId: true } } },
      });
      if (!existing) return notFound(reply, "Devis");
      // Seul un brouillon se modifie. Un devis envoyé est figé comme le PDF
      // que le client a reçu : il se rouvre d'abord (POST /:id/reopen), ce
      // qui désactive son lien. Un devis accepté, refusé ou annulé est
      // définitif.
      const refusal = quoteEditRefusal(existing);
      if (refusal) return reply.code(refusal.statusCode).send({ error: refusal.message, code: refusal.code });
      if (!Number.isInteger(body.version)) {
        return reply.code(428).send({ error: "Version du devis requise pour enregistrer les modifications.", code: "VERSION_REQUIRED" });
      }

      const client = await app.prisma.client.findFirst({ where: { id: body.clientId, userId }, select: { id: true } });
      if (!client) return reply.code(400).send({ error: "Client not found" });

      const devis = await app.prisma.$transaction(async (tx) => {
        const changed = await tx.devis.updateMany({
          where: { id: existing.id, userId, version: body.version, status: "DRAFT" },
          data: {
            // Le statut passe uniquement par les commandes de transition.
            version: { increment: 1 },
            amountCts,
            date: quoteDayOf(body.date),
            issueDate: middayOf(quoteDayOf(body.date)),
            payment: body.payment,
            legal: body.legal,
            clientReference: body.clientReference === undefined ? undefined : (body.clientReference?.trim() || null),
            subtitle: body.subtitle,
            showSubtitle: body.showSubtitle,
            validityMode: parseValidityMode(body.validityMode),
            validityDate: normalizedCustomValidityDate(body),
            clientId: body.clientId,
            // Un brouillon peut changer de devise (compte passé de l'euro au
            // franc, par exemple) ; les montants ne sont pas convertis.
            ...(body.currency ? { currency: normalizeDocumentCurrency(body.currency) } : {}),
            pdfSettings: body.pdfSettings,
            publicTokenHash: null,
          },
        });
        if (changed.count !== 1) throw new ConcurrentDocumentUpdateError();
        // Un lien qui existerait encore (envoi au résultat resté inconnu)
        // montrerait l'ancien contenu : il est désactivé avec la modification.
        await revokeQuoteLinks(tx, userId, existing.id);
        await tx.devisLine.deleteMany({ where: { devisId: existing.id } });
        await tx.devisLine.createMany({ data: lines.map((line) => ({ ...line, devisId: existing.id })) });
        return tx.devis.findUniqueOrThrow({ where: { id: existing.id }, include: includeRelations });
      });

      return serializeDevis(devis);
    } catch (error) {
      if (error instanceof ConcurrentDocumentUpdateError) {
        return reply.code(409).send({ error: error.message, code: "VERSION_CONFLICT" });
      }
      return prismaError(reply, error);
    }
  });

  // Rouvrir un devis envoyé pour le corriger : il redevient un brouillon et
  // les liens déjà envoyés au client cessent de fonctionner.
  app.post<{ Params: IdParams }>("/:id/reopen", {
    schema: {
      body: {
        type: ["object", "null"],
        additionalProperties: false,
        properties: { expectedVersion: { type: "integer", minimum: 0 } },
      },
    },
  }, async (request, reply) => {
    const { userId } = request.user;
    const body = (request.body ?? {}) as { expectedVersion?: number };
    try {
      const reopened = await reopenSentQuote(app.prisma, { userId, id: request.params.id, expectedVersion: body.expectedVersion });
      if (!reopened) return notFound(reply, "Devis");
      const devis = await app.prisma.devis.findFirst({ where: { id: reopened.id, userId }, include: includeRelations });
      return devis ? serializeDevis(devis) : notFound(reply, "Devis");
    } catch (error) {
      if (error instanceof QuoteLifecycleError) return reply.code(error.statusCode).send({ error: error.message, code: error.code });
      if (error instanceof ConcurrentDocumentUpdateError) return reply.code(409).send({ error: error.message, code: "VERSION_CONFLICT" });
      return prismaError(reply, error);
    }
  });

  app.patch("/bulk/status", {
    schema: {
      body: {
        type: "object",
        required: ["ids", "status"],
        additionalProperties: false,
        properties: {
          ids: { type: "array", items: { type: "string", minLength: 1 }, minItems: 1 },
          status: { type: "string", enum: VALID_DEVIS_STATUSES },
        },
      },
    },
  }, async (request, reply) => {
    const { userId } = request.user;
    const { ids, status } = request.body as { ids: string[]; status: string };

    try {
      const changed = await transitionManyDocumentStatuses(app.prisma, {
        userId, kind: "devis", ids, to: parseStatus("devis", status) ?? "DRAFT",
      });

      const updated = await app.prisma.devis.findMany({
        where: { id: { in: ids }, userId },
        include: includeRelations,
        orderBy: { createdAt: "desc" },
      });

      return { updated: updated.map(serializeDevis), count: changed.length };
    } catch (error) {
      if (error instanceof InvalidStatusTransitionError || error instanceof ConcurrentDocumentUpdateError) {
        return reply.code(409).send({ error: error.message });
      }
      return prismaError(reply, error);
    }
  });

  app.post("/bulk/convert", {
    schema: {
      body: {
        type: "object",
        required: ["ids"],
        additionalProperties: false,
        properties: {
          ids: { type: "array", items: { type: "string", minLength: 1 }, minItems: 1 },
        },
      },
    },
  }, async (request) => {
    const { userId } = request.user;
    const { ids } = request.body as { ids: string[] };

    const devisList = await app.prisma.devis.findMany({
      where: { id: { in: ids }, userId },
      include: includeRelations,
    });

    const results: Array<{ devisId: string; devisNumber: string; success: boolean; error?: string; facture?: any }> = [];

    for (const d of devisList) {
      if (d.status !== "ACCEPTED") {
        results.push({ devisId: d.id, devisNumber: d.number, success: false, error: `Statut "${statusLabel("devis", d.status)}" — seuls les devis acceptés peuvent être convertis` });
        continue;
      }
      if ((d as any).facture) {
        results.push({ devisId: d.id, devisNumber: d.number, success: false, error: "Ce devis est déjà lié à une facture" });
        continue;
      }

      try {
        // Une facture est datée du jour où elle est créée, comme dans
        // l'éditeur, jamais de la date du devis source.
        const factureIssueDate = new Date();
        const facture = await app.prisma.facture.create({
          data: {
            // Brouillon sans numéro : il est attribué à l'émission (MET-03).
            number: null,
            status: "DRAFT",
            amountCts: d.amountCts,
            currency: d.currency,
            date: formatDocumentDate(factureIssueDate),
            issueDate: factureIssueDate,
            // Échéance par défaut, comme dans l'éditeur ; recalculée à l'émission.
            ...convertedDue(factureIssueDate),
            payment: d.payment,
            legal: d.legal,
            subtitle: d.subtitle ?? null,
            showSubtitle: d.showSubtitle ?? false,
            clientId: d.clientId,
            devisId: d.id,
            userId,
            pdfSettings: (d.pdfSettings as any) ?? null,
            lines: d.lines?.length
              ? {
                  create: d.lines.map((l) => ({
                    label: l.label,
                    description: l.description,
                    quantityMilli: l.quantityMilli,
                    unitPriceCts: l.unitPriceCts,
                    unit: l.unit,
                    vatRateCode: l.vatRateCode,
                    vatRatePpm: l.vatRatePpm,
                  })),
                }
              : undefined,
          },
          include: {
            client: true,
            lines: { orderBy: { id: "asc" as const } },
            devis: { include: { lines: { orderBy: { id: "asc" as const } } } },
          },
        });

        await recordDocumentEvent(app.prisma, { userId, docType: "facture", docId: facture.id, type: "CREATED", source: "system" });
        results.push({
          devisId: d.id,
          devisNumber: d.number,
          success: true,
          facture: {
            ...serializeFacture(facture),
            devis: facture.devis ? serializeDevis(facture.devis) : null,
          },
        });
      } catch (error: any) {
        results.push({
          devisId: d.id,
          devisNumber: d.number,
          success: false,
          // Conversion concurrente du même devis : la contrainte unique
          // `devisId` garantit une seule facture.
          error: uniqueConstraintFields(error).includes("devisId")
            ? "Ce devis est déjà lié à une facture"
            : error.message || "Erreur inconnue",
        });
      }
    }

    const notFoundIds = ids.filter(id => !devisList.some(d => d.id === id));
    for (const id of notFoundIds) {
      results.push({ devisId: id, devisNumber: "?", success: false, error: "Devis introuvable" });
    }

    return { results };
  });

  app.post("/bulk/delete", {
    schema: {
      body: {
        type: "object",
        required: ["ids"],
        additionalProperties: false,
        properties: {
          ids: { type: "array", items: { type: "string", minLength: 1 }, minItems: 1 },
        },
      },
    },
  }, async (request) => {
    const { userId } = request.user;
    const { ids } = request.body as { ids: string[] };

    const devisList = await app.prisma.devis.findMany({
      where: { id: { in: ids }, userId },
      include: { facture: { select: { id: true, number: true } }, acceptance: { select: { devisId: true } } },
    });

    const skipped: string[] = [];
    const toDelete: string[] = [];

    for (const d of devisList) {
      // Un devis facturé, envoyé ou accepté reste : il engage le client.
      if (d.facture || quoteDeleteRefusal(d)) {
        skipped.push(d.number);
      } else {
        toDelete.push(d.id);
      }
    }

    if (toDelete.length > 0) {
      await app.prisma.$transaction(async (tx) => {
        await tx.aiDraft.updateMany({
          where: { devisId: { in: toDelete }, userId },
          data: { devisId: null },
        });
        // Les lignes partent en cascade avec le devis.
        await tx.devis.deleteMany({ where: { id: { in: toDelete }, userId, status: { in: ["DRAFT", "REFUSED", "CANCELLED"] } } });
      });
    }

    return { deleted: toDelete.length, skipped };
  });

  app.post<{ Params: IdParams }>("/:id/attachments", {
    bodyLimit: ATTACHMENT_BODY_LIMIT,
    schema: { body: attachmentBodySchema },
  }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as { filename: string; mimeType: string; data: string };

    let attachmentInput;
    try {
      attachmentInput = validateAttachmentUpload({
        ...body,
        maxBytes: config.attachmentMaxFileBytes,
      });
    } catch (error) {
      if (error instanceof AttachmentValidationError) {
        return reply.code(error.statusCode).send({ error: error.message });
      }
      throw error;
    }

    try {
      const attachment = await attachmentStorage.putForDevis(app.prisma, {
        userId,
        devisId: request.params.id,
        attachment: attachmentInput,
        quotas: {
          maxFilesPerDevis: config.attachmentMaxFilesPerDevis,
          maxFilesPerTenant: config.attachmentMaxFilesPerTenant,
          maxBytesPerTenant: config.attachmentMaxBytesPerTenant,
        },
      });
      return created(reply, attachment);
    } catch (error) {
      if (error instanceof AttachmentNotFoundError) return notFound(reply, "Devis");
      if (error instanceof AttachmentQuotaError) return reply.code(413).send({ error: error.message });
      return prismaError(reply, error);
    }
  });

  app.get<{ Params: IdParams & { attachmentId: string } }>("/:id/attachments/:attachmentId", async (request, reply) => {
    const { userId } = request.user;
    const attachment = await app.prisma.devisAttachment.findFirst({
      where: { id: request.params.attachmentId, devis: { id: request.params.id, userId } },
    });
    if (!attachment) return notFound(reply, "Pièce jointe");

    try {
      const bytes = attachmentStorage.read(attachment);
      const forceDownload = Boolean(request.query && (request.query as any).download === "1");
      // PDF/HEIC restent des téléchargements : aucun contenu actif ou plugin
      // navigateur n'est exécuté en ligne depuis une pièce jointe utilisateur.
      const inline = !forceDownload && INLINE_ATTACHMENT_TYPES.has(attachment.mimeType);
      return reply
        .header("X-Content-Type-Options", "nosniff")
        .header("Content-Security-Policy", "default-src 'none'; img-src 'self'; object-src 'none'; sandbox")
        .header("Content-Type", inline ? attachment.mimeType : "application/octet-stream")
        .header("Content-Disposition", `${inline ? "inline" : "attachment"}; filename="${encodeURIComponent(attachment.filename)}"`)
        .send(bytes);
    } catch (error) {
      if (error instanceof AttachmentIntegrityError) {
        request.log.error({ attachmentId: attachment.id }, "Attachment integrity verification failed");
        return reply.code(500).send({ error: "Pièce jointe indisponible : contrôle d’intégrité échoué." });
      }
      throw error;
    }
  });

  app.delete<{ Params: IdParams & { attachmentId: string } }>("/:id/attachments/:attachmentId", async (request, reply) => {
    const { userId } = request.user;
    const attachment = await app.prisma.devisAttachment.findFirst({
      where: { id: request.params.attachmentId, devis: { id: request.params.id, userId } },
      select: { id: true },
    });
    if (!attachment) return notFound(reply, "Pièce jointe");

    try {
      await attachmentStorage.delete(app.prisma, attachment.id);
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    const { userId } = request.user;
    try {
      const existing = await app.prisma.devis.findFirst({
        where: { id: request.params.id, userId },
        include: { facture: { select: { id: true, number: true } }, acceptance: { select: { devisId: true } } },
      });
      if (!existing) return notFound(reply, "Devis");

      if (existing.facture) {
        return reply.code(409).send({
          error: "Impossible de supprimer ce devis car une facture lui est associée.",
        });
      }
      const refusal = quoteDeleteRefusal(existing);
      if (refusal) return reply.code(refusal.statusCode).send({ error: refusal.message, code: refusal.code });

      await app.prisma.$transaction(async (tx) => {
        await tx.aiDraft.updateMany({
          where: { devisId: existing.id, userId },
          data: { devisId: null },
        });
        await tx.devis.delete({ where: { id: existing.id } });
      });
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.post<{ Params: IdParams; Body: any }>("/:id/send", { schema: { body: sendBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    let idempotencyKey: string;
    try {
      idempotencyKey = parseEmailIdempotencyKey(request.headers["idempotency-key"]);
    } catch (error) {
      if (error instanceof SendDocumentError) return reply.code(error.statusCode).send(sendErrorBody(error));
      throw error;
    }
    const devis = await app.prisma.devis.findFirst({
      where: { id: request.params.id, userId },
      include: includeRelations,
    });
    if (!devis) return notFound(reply, "Devis");

    try {
      const { record } = await deliverQuoteEmail({ prisma: app.prisma, mailer, renderPdf: renderFor }, userId, devis, idempotencyKey, request.body as SendBody);
      // Toujours relu : le statut a pu avancer, et un renvoi réussi efface le
      // repère « non remis » (il se déduit du dernier e-mail parti).
      const updated = await app.prisma.devis.findFirst({ where: { id: devis.id, userId }, include: includeRelations }) ?? devis;
      return { email: serializeEmail(record), devis: serializeDevis(updated) };
    } catch (error) {
      if (error instanceof PdfServiceError) {
        return reply.code(502).send({ error: "Génération du PDF indisponible. Réessaie plus tard." });
      }
      if (error instanceof SendDocumentError) {
        return reply.code(error.statusCode).send(sendErrorBody(error));
      }
      return prismaError(reply, error);
    }
  });

  app.get<{ Params: IdParams }>("/:id/emails", async (request, reply) => {
    const { userId } = request.user;
    const devis = await app.prisma.devis.findFirst({ where: { id: request.params.id, userId }, select: { id: true } });
    if (!devis) return notFound(reply, "Devis");
    const emails = await app.prisma.emailMessage.findMany({
      where: { devisId: devis.id, userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return emails.map(serializeEmail);
  });

  app.get<{ Params: IdParams }>("/:id/timeline", async (request, reply) => {
    const { userId } = request.user;
    const devis = await app.prisma.devis.findFirst({ where: { id: request.params.id, userId }, select: { id: true } });
    if (!devis) return notFound(reply, "Devis");
    const events = await app.prisma.documentEvent.findMany({
      where: { devisId: devis.id, userId },
      orderBy: { occurredAt: "asc" },
      take: 100,
    });
    return serializeTimeline(events, "devis");
  });
  };
}

export const devisRoutes = makeDevisRoutes();

