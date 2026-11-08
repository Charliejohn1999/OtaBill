import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";
import { createMailer, type Mailer } from "../services/mailer.js";
import { parseEmailIdempotencyKey, sendDocumentEmail, SendDocumentError } from "../domain/sendDocument.js";
import { serializeDevis, serializeFacture, serializeEmail } from "../utils/serialization.js";
import { createWithDocumentNumber, DocumentNumberCollisionError, uniqueConstraintFields } from "../utils/documentNumbers.js";
import { recordDocumentEvent, serializeTimeline } from "../domain/documentEvents.js";
import { derivePublicToken, hashPublicToken, publicDocumentUrl } from "../domain/publicToken.js";
import { config } from "../config.js";
import { createHash } from "node:crypto";
import { acceptedStatusInputs, InvalidStatusTransitionError, parseStatus, statusLabel } from "../domain/status.js";
import { ConcurrentDocumentUpdateError, transitionDocumentStatus, transitionManyDocumentStatuses } from "../domain/statusCommands.js";
import { parseValidityMode, VALIDITY_MODES } from "../domain/validity.js";
import { normalizeLines } from "../domain/totals.js";
import { assignVatRates, computeVatTotals } from "../domain/vat.js";
import { UNIT_CODES } from "../domain/units.js";
import { packFor } from "../countries/index.js";
import { generateDocumentPdf, generateDocumentPdfPreview, PdfDocumentNotFoundError, PdfServiceError, type PdfPreviewInput } from "../services/pdfService.js";
import { normalizeDocumentCurrency } from "../domain/currency.js";
import { formatDocumentDate } from "../domain/documentDate.js";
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
  lines: LineInput[];
  pdfSettings?: any;
};

const VALID_DEVIS_STATUSES = acceptedStatusInputs("devis");

const lineInputSchema = {
  type: "object",
  required: ["label", "quantity", "unitPrice"],
  additionalProperties: false,
  properties: {
    label: { type: "string", minLength: 1, maxLength: 200 },
    description: { type: ["string", "null"], maxLength: 5000 },
    quantity: { type: "number", exclusiveMinimum: 0 },
    unitPrice: { type: "number", minimum: 0 },
    vatRateCode: { type: ["string", "null"], maxLength: 30 },
    unit: { type: ["string", "null"], enum: [...UNIT_CODES, null] },
  },
};

function parseNullableDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toDateOnly(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  const text = String(value).trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const fr = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (fr) return `${fr[3]}-${fr[2]}-${fr[1]}`;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function validateValidity(body: DevisBody): string | null {
  const mode = parseValidityMode(body.validityMode);
  if (mode !== "CUSTOM") return null;
  const issueDate = toDateOnly(body.date) ?? toDateOnly(new Date());
  const validityDate = toDateOnly(body.validityDate);
  if (!validityDate) return "Choisis une date de validité personnalisée.";
  if (issueDate && validityDate < issueDate) {
    return "La date de validité ne peut pas être antérieure à la date d'émission du devis.";
  }
  return null;
}

function normalizedCustomValidityDate(body: DevisBody) {
  return parseValidityMode(body.validityMode) === "CUSTOM" ? parseNullableDate(body.validityDate) : null;
}

async function resolveLinesAndTotal(prisma: any, userId: string, rawLines: LineInput[]) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { countryCode: true, vatRegime: true, defaultCurrency: true },
  });
  const pack = packFor(user?.countryCode ?? "CH");
  const lines = await assignVatRates(prisma, pack, user?.vatRegime ?? "FRANCHISE", normalizeLines(rawLines));
  const totals = computeVatTotals(lines);
  return { lines, totals, currency: normalizeDocumentCurrency(user?.defaultCurrency, pack.currency) };
}

const devisBodySchema = {
  type: "object",
  required: ["status", "amount", "clientId", "lines"],
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: VALID_DEVIS_STATUSES },
    version: { type: "integer", minimum: 0 },
    amount: { type: "number", minimum: 0 },
    date: { type: ["string", "null"] },
    payment: { type: ["string", "null"] },
    legal: { type: ["string", "null"] },
    clientReference: { type: ["string", "null"], maxLength: 100 },
    subtitle: { type: ["string", "null"] },
    showSubtitle: { type: "boolean" },
    validityMode: { type: ["string", "null"], enum: [...VALIDITY_MODES, null] },
    validityDate: { type: ["string", "null"] },
    clientId: { type: "string", minLength: 1 },
    lines: { type: "array", items: lineInputSchema, minItems: 1, maxItems: 100 },
    pdfSettings: { type: ["object", "null"] },
  },
};

const pdfPreviewBodySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    number: { type: ["string", "null"] },
    currency: { type: ["string", "null"], enum: ["CHF", "EUR", "USD", "GBP", null] },
    date: { type: ["string", "null"] },
    payment: { type: ["string", "null"] },
    legal: { type: ["string", "null"] },
    clientReference: { type: ["string", "null"], maxLength: 100 },
    subtitle: { type: ["string", "null"] },
    showSubtitle: { type: "boolean" },
    validityMode: { type: ["string", "null"] },
    validityDate: { type: ["string", "null"] },
    amount: { type: "number" },
    theme: { type: "string" },
    client: { type: "object", additionalProperties: true },
    lines: {
      type: "array",
      items: {
        type: "object",
        required: ["label", "quantity", "unitPrice"],
        additionalProperties: false,
        properties: {
          label: { type: "string" },
          description: { type: ["string", "null"] },
          quantity: { type: "number" },
          unitPrice: { type: "number" },
          vatRateCode: { type: ["string", "null"] },
          unit: { type: ["string", "null"], enum: [...UNIT_CODES, null] },
        },
      },
    },
    settings: { type: "object", additionalProperties: true },
  },
};

const includeRelations = {
  client: true,
  lines: { orderBy: { id: "asc" as const } },
  attachments: {
    select: { id: true, filename: true, mimeType: true, size: true, sha256: true, createdAt: true },
    orderBy: { createdAt: "asc" as const },
  },
};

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

type SendBody = { to?: string | null; subject?: string | null; message?: string | null; ccSelf?: boolean };

const sendBodySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    to: { type: ["string", "null"], maxLength: 200 },
    subject: { type: ["string", "null"], maxLength: 300 },
    message: { type: ["string", "null"], maxLength: 10000 },
    ccSelf: { type: "boolean" },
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
  app.get<{ Querystring: PageQuery }>("/page", { schema: { querystring: pageQuerySchema } }, async (request, reply) => {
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
            currency,
            date: body.date,
            // Date métier (source de vérité des calculs de validité). La chaîne
            // `date` reste purement d'affichage.
            issueDate: new Date(),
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
      // Verrou d'immutabilité : un devis accepté ne peut plus être modifié
      // (le contenu accepté, figé via l'artefact, reste probant).
      if (existing.acceptance || ["ACCEPTED", "REFUSED", "CANCELLED"].includes(existing.status)) {
        return reply.code(409).send({ error: "Ce devis est dans un état définitif et ne peut plus être modifié." });
      }
      if (!Number.isInteger(body.version)) {
        return reply.code(428).send({ error: "Version du devis requise pour enregistrer les modifications.", code: "VERSION_REQUIRED" });
      }

      const client = await app.prisma.client.findFirst({ where: { id: body.clientId, userId }, select: { id: true } });
      if (!client) return reply.code(400).send({ error: "Client not found" });

      const devis = await app.prisma.$transaction(async (tx) => {
        const changed = await tx.devis.updateMany({
          where: { id: existing.id, userId, version: body.version },
          data: {
            // Le statut passe uniquement par les commandes de transition.
            version: { increment: 1 },
            amountCts,
            date: body.date,
            payment: body.payment,
            legal: body.legal,
            clientReference: body.clientReference === undefined ? undefined : (body.clientReference?.trim() || null),
            subtitle: body.subtitle,
            showSubtitle: body.showSubtitle,
            validityMode: parseValidityMode(body.validityMode),
            validityDate: normalizedCustomValidityDate(body),
            clientId: body.clientId,
            pdfSettings: body.pdfSettings,
          },
        });
        if (changed.count !== 1) throw new ConcurrentDocumentUpdateError();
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
      include: { ...includeRelations, facture: { select: { id: true } } },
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
        const facture = await createWithDocumentNumber({
          prisma: app.prisma,
          userId,
          prefix: "F",
          log: request.log,
          create: (tx, number) => tx.facture.create({
            data: {
              number,
              status: "DRAFT",
              amountCts: d.amountCts,
              currency: d.currency,
              date: formatDocumentDate(factureIssueDate),
              issueDate: factureIssueDate,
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
          }),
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
          error: error instanceof DocumentNumberCollisionError
            ? "Impossible de créer la facture. Un numéro existe déjà, réessaie."
            // Conversion concurrente du même devis : la contrainte unique
            // `devisId` garantit une seule facture.
            : uniqueConstraintFields(error).includes("devisId")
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
      include: { facture: { select: { id: true, number: true } } },
    });

    const skipped: string[] = [];
    const toDelete: string[] = [];

    for (const d of devisList) {
      if (d.facture) {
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
        await tx.devisLine.deleteMany({ where: { devisId: { in: toDelete } } });
        await tx.devis.deleteMany({ where: { id: { in: toDelete } } });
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
        include: { facture: { select: { id: true, number: true } } },
      });
      if (!existing) return notFound(reply, "Devis");

      if (existing.facture) {
        return reply.code(409).send({
          error: "Impossible de supprimer ce devis car une facture lui est associée.",
        });
      }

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
      if (error instanceof SendDocumentError) return reply.code(error.statusCode).send({ error: error.message });
      throw error;
    }
    const devis = await app.prisma.devis.findFirst({
      where: { id: request.params.id, userId },
      include: includeRelations,
    });
    if (!devis) return notFound(reply, "Devis");

    const user = await app.prisma.user.findUnique({ where: { id: userId } });

    let pdf: Buffer;
    try {
      pdf = await renderFor(app.prisma, userId, devis.id);
    } catch (error) {
      if (error instanceof PdfServiceError) {
        return reply.code(502).send({ error: "Génération du PDF indisponible. Réessaie plus tard." });
      }
      return prismaError(reply, error);
    }

    // Token déterministe par intention d'envoi : un retry conserve le même
    // lien, un nouvel envoi ajoute un accès sans invalider les précédents.
    const publicToken = derivePublicToken(config.publicLinkSecret, { userId, docType: "devis", docId: devis.id, idempotencyKey });
    const accepted = await app.prisma.devisAcceptance.findUnique({ where: { devisId: devis.id }, select: { devisId: true } });

    try {
      const { record, sent } = await sendDocumentEmail(app.prisma, userId, mailer, {
        docType: "devis",
        doc: { id: devis.id, number: devis.number, amountCts: devis.amountCts, currency: devis.currency, payment: devis.payment },
        emitter: user ?? {},
        client: devis.client ?? {},
        pdf,
        publicUrl: publicDocumentUrl(config.frontendUrl, publicToken),
        publicAccess: { tokenHash: hashPublicToken(publicToken) },
        idempotencyKey,
        body: request.body as SendBody,
      });

      // Le lien versionné possède déjà son PDF exact. L'artefact global reste
      // la dernière version partagée pour les anciens liens ; on ne le met à
      // jour qu'après un succès/replay confirmé et jamais après un conflit de
      // clé. Une version acceptée demeure strictement inchangée.
      if (sent && !accepted) {
        const artifactSha = createHash("sha256").update(pdf).digest("hex");
        await app.prisma.devisArtifact.upsert({
          where: { devisId: devis.id },
          create: { devisId: devis.id, pdf: new Uint8Array(pdf), sha256: artifactSha, sizeBytes: pdf.length },
          update: { pdf: new Uint8Array(pdf), sha256: artifactSha, sizeBytes: pdf.length },
        });
      }

      // Livraison échouée : on ne fait pas avancer le statut. La réponse reste
      // un 200 (record.status = "failed", record.error décrit le motif).
      let updated = devis;
      if (sent && devis.status === "DRAFT") {
        await transitionDocumentStatus(app.prisma, { userId, kind: "devis", id: devis.id, to: "SENT", source: "system" });
        updated = await app.prisma.devis.findFirst({ where: { id: devis.id, userId }, include: includeRelations }) ?? devis;
      }
      return { email: serializeEmail(record), devis: serializeDevis(updated) };
    } catch (error) {
      if (error instanceof SendDocumentError) {
        return reply.code(error.statusCode).send({ error: error.message });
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

