import { issuedCreditSelection } from "../domain/invoiceBalance.js";
import type { FastifyPluginAsync } from "fastify";
import { invoiceDisplayStatusWhere } from "../domain/followUp.js";
import { created, notFound, prismaError } from "../utils/http.js";
import { createMailer, type Mailer } from "../services/mailer.js";
import { parseEmailIdempotencyKey, sendDocumentEmail, SendDocumentError } from "../domain/sendDocument.js";
import { serializeDevis, serializeFacture, serializeEmail } from "../utils/serialization.js";
import { createWithDocumentNumber, DocumentNumberCollisionError, uniqueConstraintFields } from "../utils/documentNumbers.js";
import { acceptedStatusInputs, InvalidStatusTransitionError, parseStatus, statusLabel } from "../domain/status.js";
import { ConcurrentDocumentUpdateError, transitionDocumentStatus, transitionManyDocumentStatuses } from "../domain/statusCommands.js";
import { normalizeLines } from "../domain/totals.js";
import { assignVatRates, computeVatTotals } from "../domain/vat.js";
import { UNIT_CODES } from "../domain/units.js";
import { packFor } from "../countries/index.js";
import { IssueInProgressError, IssueValidationError, issueFactureIfNeeded, type IssuanceSource } from "../domain/issuance.js";
import { DUE_MODES, parseDueMode, resolveDue } from "../domain/dueTerms.js";
import { recordDocumentEvent, serializeTimeline } from "../domain/documentEvents.js";
import { evaluateReminder } from "../domain/reminderPolicy.js";
import { derivePublicToken, hashPublicToken, publicDocumentUrl } from "../domain/publicToken.js";
import { config } from "../config.js";
import { generateDocumentPdf, generateDocumentPdfPreview, PdfDocumentNotFoundError, PdfServiceError, type PdfPreviewInput } from "../services/pdfService.js";
import { normalizeDocumentCurrency } from "../domain/currency.js";
import { cursorWhere, decodeCursor, InvalidCursorError, pageDirection, pageQuerySchema, pageResult, type PageQuery } from "../utils/pagination.js";
import { FinancialCommandError, parseFinancialCommandKey, recordFullPayment } from "../domain/payments.js";
import { finalizeCreditedInvoice, reserveCreditNote } from "../domain/credits.js";

type IdParams = { id: string };

type LineInput = {
  label: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  vatRateCode?: string | null;
  unit?: string | null;
};

type FactureBody = {
  version?: number;
  status: string;
  amount: number;
  date?: string | null;
  due?: string | null;
  dueDate?: string | null;
  dueMode?: string | null;
  dueDays?: number | null;
  paidAt?: string | null;
  paymentMethod?: string | null;
  payment?: string | null;
  legal?: string | null;
  subtitle?: string | null;
  showSubtitle?: boolean;
  clientId: string;
  devisId?: string | null;
  lines: LineInput[];
  pdfSettings?: any;
};

type FactureStatusBody = {
  status: string;
  expectedVersion?: number;
};

const VALID_FACTURE_STATUSES = acceptedStatusInputs("facture");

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

const factureBodySchema = {
  type: "object",
  required: ["status", "amount", "clientId", "lines"],
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: VALID_FACTURE_STATUSES },
    version: { type: "integer", minimum: 0 },
    amount: { type: "number", minimum: 0 },
    date: { type: ["string", "null"] },
    due: { type: ["string", "null"] },
    dueDate: { type: ["string", "null"] },
    dueMode: { type: ["string", "null"], enum: [...DUE_MODES, null] },
    dueDays: { type: ["integer", "null"] },
    paidAt: { type: ["string", "null"] },
    paymentMethod: { type: ["string", "null"] },
    payment: { type: ["string", "null"] },
    legal: { type: ["string", "null"] },
    subtitle: { type: ["string", "null"] },
    showSubtitle: { type: "boolean" },
    clientId: { type: "string", minLength: 1 },
    devisId: { type: ["string", "null"] },
    lines: { type: "array", items: lineInputSchema, minItems: 1, maxItems: 100 },
    pdfSettings: { type: ["object", "null"] },
  },
};

const factureStatusBodySchema = {
  type: "object",
  required: ["status"],
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: VALID_FACTURE_STATUSES },
    expectedVersion: { type: "integer", minimum: 0 },
  },
};

const paymentBodySchema = {
  type: "object",
  required: ["paidAt", "paymentMethod"],
  additionalProperties: false,
  properties: {
    paidAt: { type: "string", minLength: 8, maxLength: 40 },
    paymentMethod: { type: "string", minLength: 1, maxLength: 100 },
    expectedVersion: { type: "integer", minimum: 0 },
  },
};

function parseNullableDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Champs d'échéance à persister. Si un mode structuré est fourni, on dérive
// dueDate/due/dueDays de ce mode et de la date d'ancrage (date de facture) ;
// sinon on conserve les champs libres (compat ascendante des anciens clients).
function resolveDueFields(body: FactureBody, anchor: Date) {
  if (body.dueMode == null) {
    return { dueMode: null, dueDays: null, dueDate: parseNullableDate(body.dueDate), due: body.due ?? null };
  }
  const resolved = resolveDue(parseDueMode(body.dueMode), anchor, body.dueDate);
  return { dueMode: resolved.dueMode, dueDays: resolved.dueDays, dueDate: resolved.dueDate, due: resolved.due };
}

const NOT_ACCEPTED_SOURCE_MESSAGE = "Seul un devis accepté peut être converti en facture.";

const includeRelations = {
  avoirs: issuedCreditSelection,
  client: true,
  lines: { orderBy: { id: "asc" as const } },
  devis: {
    include: {
      lines: { orderBy: { id: "asc" as const } },
    },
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
    subtitle: { type: ["string", "null"] },
    showSubtitle: { type: "boolean" },
    amount: { type: "number" },
    due: { type: ["string", "null"] },
    dueDate: { type: ["string", "null"] },
    sourceQuote: { type: ["string", "null"] },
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

function serializeFactureWithRelations<T extends Parameters<typeof serializeFacture>[0] & { devis?: Parameters<typeof serializeDevis>[0] | null }>(facture: T) {
  return {
    ...serializeFacture(facture),
    devis: facture.devis ? serializeDevis(facture.devis) : null,
  };
}

type RenderPdfFor = (app: any, userId: string, factureId: string, source: IssuanceSource) => Promise<Buffer>;

const ISSUED_LOCKED_MESSAGE = "Cette facture est émise et ne peut plus être modifiée. Crée un avoir pour la corriger.";

const avoirBodySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    lines: { type: "array", items: lineInputSchema, minItems: 1, maxItems: 100 },
    reason: { type: ["string", "null"], maxLength: 500 },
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

export function makeFactureRoutes(renderPdfFor?: RenderPdfFor, mailer: Mailer = createMailer()): FastifyPluginAsync {
  const renderFor: RenderPdfFor = renderPdfFor ?? (async (appRef, userId, factureId, issuanceSource) =>
    (await generateDocumentPdf(appRef.prisma, { userId, docType: "facture", docId: factureId, issuanceSource })).buffer);

  return async (app) => {
  app.get<{ Querystring: PageQuery }>("/page", { schema: { querystring: pageQuerySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const limit = request.query.limit ?? 50;
    const direction = pageDirection(request.query.sort);
    try {
      const cursor = decodeCursor(request.query.cursor, direction);
      const search = request.query.search?.trim();
      const parsedStatus = request.query.status ? parseStatus("facture", request.query.status) : null;
      if (request.query.status && !parsedStatus) return reply.code(400).send({ error: "Statut de facture invalide." });
      // Filtre sur le statut AFFICHÉ : « en retard » regroupe les factures dont
      // l'échéance est passée, « émise » / « envoyée » les excluent.
      const statusWhere = parsedStatus
        ? (invoiceDisplayStatusWhere(parsedStatus, new Date()) ?? { status: parsedStatus })
        : {};
      const rows = await app.prisma.facture.findMany({
        where: {
          userId,
          ...cursorWhere(cursor, direction),
          ...(request.query.clientId ? { clientId: request.query.clientId } : {}),
          AND: [
            statusWhere,
            ...(search ? [{ OR: [
              { number: { contains: search, mode: "insensitive" as const } },
              { client: { name: { contains: search, mode: "insensitive" as const } } },
            ] }] : []),
          ],
        },
        include: includeRelations,
        orderBy: [{ createdAt: direction }, { id: direction }],
        take: limit + 1,
      });
      return pageResult(rows, limit, direction, serializeFactureWithRelations);
    } catch (error) {
      if (error instanceof InvalidCursorError) return reply.code(400).send({ error: error.message });
      throw error;
    }
  });

  const issue = (userId: string, factureId: string, source: "user" | "system" = "user") =>
    issueFactureIfNeeded(app.prisma, userId, factureId, (snapshot) => renderFor(app, userId, factureId, snapshot), source);

  app.get("/", async (request) => {
    const { userId } = request.user;
    const factures = await app.prisma.facture.findMany({
      where: { userId },
      include: includeRelations,
      orderBy: { createdAt: "desc" },
    });
    return factures.map(serializeFactureWithRelations);
  });

  app.post("/", { schema: { body: factureBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as FactureBody;

    const client = await app.prisma.client.findFirst({ where: { id: body.clientId, userId }, select: { id: true } });
    if (!client) return reply.code(400).send({ error: "Client not found" });

    let sourceDevis: { clientId: string; currency: string; status: string; facture: { id: string } | null } | null = null;
    if (body.devisId) {
      sourceDevis = await app.prisma.devis.findFirst({
        where: { id: body.devisId, userId },
        include: { facture: { select: { id: true } } },
      });
      if (!sourceDevis) return reply.code(400).send({ error: "Devis not found" });
      if (sourceDevis.clientId !== body.clientId) {
        return reply.code(400).send({ error: "Le client de la facture doit correspondre au devis source." });
      }
      if (sourceDevis.status !== "ACCEPTED") {
        return reply.code(409).send({ error: NOT_ACCEPTED_SOURCE_MESSAGE });
      }
      if (sourceDevis.facture) {
        return reply.code(409).send({ error: "Ce devis a déjà été converti en facture." });
      }
    }

    const { lines, totals, currency: profileCurrency } = await resolveLinesAndTotal(app.prisma, userId, body.lines);
    const amountCts = totals.totalCts;

    if (amountCts <= 0) {
      return reply.code(400).send({ error: "Le montant de la facture doit être strictement positif." });
    }

    const factureIssueDate = new Date();
    try {
      const facture = await createWithDocumentNumber({
        prisma: app.prisma,
        userId,
        prefix: "F",
        log: request.log,
        create: (tx, number) => tx.facture.create({
          data: {
            number,
            // Invariant absolu : création et autosave restent des brouillons.
            // L'émission passe exclusivement par POST /:id/issue.
            status: "DRAFT",
            amountCts,
            currency: sourceDevis?.currency ?? profileCurrency,
            date: body.date,
            // Date métier (source de vérité de l'échéance) ; `date` reste l'affichage.
            issueDate: factureIssueDate,
            // Échéance ancrée sur la date métier de la facture.
            ...resolveDueFields(body, factureIssueDate),
            paidAt: null,
            paymentMethod: null,
            payment: body.payment,
            legal: body.legal,
            subtitle: body.subtitle ?? null,
            showSubtitle: body.showSubtitle ?? false,
            clientId: body.clientId,
            devisId: body.devisId,
            userId,
            pdfSettings: body.pdfSettings ?? null,
            lines: { create: lines },
          },
          include: includeRelations,
        }),
      });
      await recordDocumentEvent(app.prisma, { userId, docType: "facture", docId: facture.id, type: "CREATED", source: "system" });
      return created(reply, serializeFactureWithRelations(facture));
    } catch (error) {
      if (error instanceof IssueValidationError) {
        return reply.code(422).send({ error: error.message, issues: error.issues });
      }
      if (error instanceof DocumentNumberCollisionError) {
        return reply.code(409).send({ error: "Impossible d’enregistrer la facture. Un numéro existe déjà, réessaie." });
      }
      if (uniqueConstraintFields(error).includes("devisId")) {
        request.log.warn({ err: error, code: "P2002", target: uniqueConstraintFields(error) }, "Prisma unique constraint violation");
        return reply.code(409).send({ error: "Ce devis a déjà été converti en facture." });
      }
      return prismaError(reply, error, {
        log: request.log,
        uniqueMessage: "Impossible d’enregistrer la facture. Un numéro existe déjà, réessaie.",
      });
    }
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const { userId } = request.user;
    const facture = await app.prisma.facture.findFirst({
      where: { id: request.params.id, userId },
      include: includeRelations,
    });
    return facture ? serializeFactureWithRelations(facture) : notFound(reply, "Facture");
  });

  app.post<{ Params: IdParams }>("/:id/issue", async (request, reply) => {
    const { userId } = request.user;
    try {
      const facture = await issue(userId, request.params.id);
      if (!facture) return notFound(reply, "Facture");
      return serializeFactureWithRelations(facture);
    } catch (error) {
      if (error instanceof IssueInProgressError) {
        return reply.header("Retry-After", String(error.retryAfterSeconds)).code(409).send({ error: error.message });
      }
      if (error instanceof IssueValidationError) {
        return reply.code(422).send({ error: error.message, issues: error.issues });
      }
      if (error instanceof PdfServiceError) {
        request.log.error({ err: error }, "Émission impossible : rendu PDF en échec");
        return reply.code(502).send({ error: "Émission impossible : le service PDF ne répond pas. Réessaie." });
      }
      return prismaError(reply, error);
    }
  });

  app.get<{ Params: IdParams; Querystring: { theme?: string } }>("/:id/pdf", async (request, reply) => {
    const { userId } = request.user;

    const artifact = await app.prisma.factureArtifact.findFirst({
      where: { factureId: request.params.id, facture: { userId } },
    });
    if (artifact) {
      return reply
        .header("Content-Type", "application/pdf")
        .header("Content-Disposition", `inline; filename="${request.params.id}.pdf"`)
        .header("X-Document-Sha256", artifact.sha256)
        .send(Buffer.from(artifact.pdf));
    }

    try {
      const { buffer, filename } = await generateDocumentPdf(app.prisma, {
        userId,
        docType: "facture",
        docId: request.params.id,
        theme: request.query.theme,
      });
      return reply
        .header("Content-Type", "application/pdf")
        .header("Content-Disposition", `inline; filename="${filename}"`)
        .send(buffer);
    } catch (error) {
      if (error instanceof PdfDocumentNotFoundError) return notFound(reply, "Facture");
      if (error instanceof PdfServiceError) {
        request.log.error({ err: error }, "Échec de génération du PDF (facture)");
        return reply.code(502).send({ error: "Génération du PDF indisponible. Réessaie plus tard." });
      }
      return prismaError(reply, error);
    }
  });

  app.post("/preview-pdf", { schema: { body: pdfPreviewBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    try {
      const { buffer, filename } = await generateDocumentPdfPreview(app.prisma, {
        userId,
        docType: "facture",
        input: request.body as PdfPreviewInput,
      });
      return reply
        .header("Content-Type", "application/pdf")
        .header("Content-Disposition", `inline; filename="${filename}"`)
        .send(buffer);
    } catch (error) {
      if (error instanceof PdfServiceError) {
        request.log.error({ err: error }, "Échec de l'aperçu PDF (facture)");
        return reply.code(502).send({ error: "Aperçu PDF indisponible. Réessaie plus tard." });
      }
      return prismaError(reply, error);
    }
  });

  app.patch<{ Params: IdParams }>("/:id/status", { schema: { body: factureStatusBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as FactureStatusBody;

    try {
      const targetStatus = parseStatus("facture", body.status) ?? "DRAFT";
      if (["DRAFT", "ISSUED", "PAID", "CANCELLED"].includes(targetStatus)) {
        return reply.code(409).send({
          error: targetStatus === "PAID"
            ? "Utilisez la commande de règlement intégral pour marquer cette facture payée."
            : "Ce statut ne peut être appliqué que par sa commande métier dédiée.",
        });
      }
      const changed = await transitionDocumentStatus(app.prisma, {
        userId, kind: "facture", id: request.params.id, to: targetStatus,
        expectedVersion: body.expectedVersion,
      });
      if (!changed) return notFound(reply, "Facture");
      const facture = await app.prisma.facture.findFirst({ where: { id: changed.id, userId }, include: includeRelations });
      if (!facture) return notFound(reply, "Facture");
      return serializeFactureWithRelations(facture);
    } catch (error) {
      if (error instanceof InvalidStatusTransitionError || error instanceof ConcurrentDocumentUpdateError) {
        return reply.code(409).send({ error: error.message });
      }
      return prismaError(reply, error);
    }
  });

  app.post<{ Params: IdParams }>("/:id/pay", { schema: { body: paymentBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    try {
      const idempotencyKey = parseFinancialCommandKey(request.headers["idempotency-key"]);
      const body = request.body as { paidAt: string; paymentMethod: string; expectedVersion?: number };
      const result = await recordFullPayment(app.prisma, {
        userId,
        factureId: request.params.id,
        idempotencyKey,
        paidAt: new Date(body.paidAt),
        paymentMethod: body.paymentMethod,
        expectedVersion: body.expectedVersion,
      });
      if (!result) return notFound(reply, "Facture");
      const facture = await app.prisma.facture.findFirst({
        where: { id: result.facture.id, userId },
        include: includeRelations,
      });
      if (!facture) return notFound(reply, "Facture");
      return { facture: serializeFactureWithRelations(facture), replayed: result.replayed };
    } catch (error) {
      if (error instanceof FinancialCommandError) return reply.code(error.statusCode).send({ error: error.message });
      if (error instanceof InvalidStatusTransitionError || error instanceof ConcurrentDocumentUpdateError) {
        return reply.code(409).send({ error: error.message });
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
          status: { type: "string", enum: VALID_FACTURE_STATUSES },
        },
      },
    },
  }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as { ids: string[]; status: string };

    try {
      const targetStatus = parseStatus("facture", body.status) ?? "DRAFT";
      if (["DRAFT", "ISSUED", "PAID", "CANCELLED"].includes(targetStatus)) {
        return reply.code(409).send({
          error: targetStatus === "PAID"
            ? "Utilisez la commande de règlement intégral en lot."
            : "Ce statut requiert une commande métier dédiée.",
        });
      }
      const changed = await transitionManyDocumentStatuses(app.prisma, {
        userId, kind: "facture", ids: body.ids, to: targetStatus,
      });

      const updated = await app.prisma.facture.findMany({
        where: { id: { in: body.ids }, userId },
        include: includeRelations,
        orderBy: { createdAt: "desc" },
      });

      return { updated: updated.map(serializeFactureWithRelations), count: changed.length };
    } catch (error) {
      if (error instanceof InvalidStatusTransitionError || error instanceof ConcurrentDocumentUpdateError) {
        return reply.code(409).send({ error: error.message });
      }
      return prismaError(reply, error);
    }
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: factureBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as FactureBody;

    try {
      const existing = await app.prisma.facture.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Facture");
      if (existing.issuedAt) {
        return reply.code(409).send({ error: ISSUED_LOCKED_MESSAGE });
      }
      if (existing.issuanceToken) {
        return reply.code(409).send({ error: "Émission en cours : réessaie après sa finalisation.", code: "ISSUANCE_IN_PROGRESS" });
      }
      if (!Number.isInteger(body.version)) {
        return reply.code(428).send({ error: "Version de la facture requise pour enregistrer les modifications.", code: "VERSION_REQUIRED" });
      }

      const { lines, totals } = await resolveLinesAndTotal(app.prisma, userId, body.lines);
      const amountCts = totals.totalCts;
      if (amountCts <= 0) {
        return reply.code(400).send({ error: "Le montant de la facture doit être strictement positif." });
      }

      const client = await app.prisma.client.findFirst({ where: { id: body.clientId, userId }, select: { id: true } });
      if (!client) return reply.code(400).send({ error: "Client not found" });

      if (body.devisId) {
        const sourceDevis = await app.prisma.devis.findFirst({
          where: { id: body.devisId, userId },
          include: { facture: { select: { id: true } } },
        });
        if (!sourceDevis) return reply.code(400).send({ error: "Devis not found" });
        if (sourceDevis.clientId !== body.clientId) {
          return reply.code(400).send({ error: "Le client de la facture doit correspondre au devis source." });
        }
        // Un brouillon déjà lié garde son lien ; seul un nouveau lien exige
        // un devis accepté.
        if (body.devisId !== existing.devisId && sourceDevis.status !== "ACCEPTED") {
          return reply.code(409).send({ error: NOT_ACCEPTED_SOURCE_MESSAGE });
        }
        if (sourceDevis.facture && sourceDevis.facture.id !== existing.id) {
          return reply.code(409).send({ error: "Ce devis a déjà été converti en facture." });
        }
      }

      const facture = await app.prisma.$transaction(async (tx) => {
        const changed = await tx.facture.updateMany({
          where: { id: existing.id, userId, version: body.version, issuedAt: null, issuanceToken: null },
          data: {
            // Une mise à jour de contenu ne peut jamais être un raccourci vers
            // l'émission ou le paiement.
            status: "DRAFT",
            version: { increment: 1 },
            amountCts,
            date: body.date,
            // Ancrage stable sur la date métier (repli createdAt pour l'historique).
            ...resolveDueFields(body, existing.issueDate ?? existing.createdAt),
            paidAt: null,
            paymentMethod: null,
            payment: body.payment,
            legal: body.legal,
            subtitle: body.subtitle,
            showSubtitle: body.showSubtitle,
            clientId: body.clientId,
            devisId: body.devisId,
            pdfSettings: body.pdfSettings,
          },
        });
        if (changed.count !== 1) throw new ConcurrentDocumentUpdateError();
        await tx.factureLine.deleteMany({ where: { factureId: existing.id } });
        await tx.factureLine.createMany({ data: lines.map((line) => ({ ...line, factureId: existing.id })) });
        return tx.facture.findUniqueOrThrow({ where: { id: existing.id }, include: includeRelations });
      });

      return serializeFactureWithRelations(facture);
    } catch (error) {
      if (error instanceof ConcurrentDocumentUpdateError) {
        return reply.code(409).send({ error: error.message, code: "VERSION_CONFLICT" });
      }
      return prismaError(reply, error);
    }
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

    const facturesList = await app.prisma.facture.findMany({
      where: { id: { in: ids }, userId },
      select: { id: true, number: true, issuedAt: true },
    });

    const skipped = facturesList.filter(f => f.issuedAt).map(f => f.number);
    const toDelete = facturesList.filter(f => !f.issuedAt).map(f => f.id);

    if (toDelete.length > 0) {
      await app.prisma.$transaction(async (tx) => {
        await tx.factureLine.deleteMany({ where: { factureId: { in: toDelete } } });
        await tx.facture.deleteMany({ where: { id: { in: toDelete } } });
      });
    }

    return { deleted: toDelete.length, skipped };
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    const { userId } = request.user;
    try {
      const existing = await app.prisma.facture.findFirst({
        where: { id: request.params.id, userId },
        select: { id: true, issuedAt: true },
      });
      if (!existing) return notFound(reply, "Facture");
      if (existing.issuedAt) {
        return reply.code(409).send({ error: "Une facture émise ne se supprime pas : crée un avoir pour l'annuler." });
      }

      await app.prisma.$transaction(async (tx) => {
        await tx.factureLine.deleteMany({ where: { factureId: existing.id } });
        await tx.facture.delete({ where: { id: existing.id } });
      });
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.post<{ Params: IdParams }>("/:id/avoir", { schema: { body: avoirBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as { lines?: LineInput[]; reason?: string | null };
    let idempotencyKey: string;
    try {
      idempotencyKey = parseFinancialCommandKey(request.headers["idempotency-key"]);
    } catch (error) {
      if (error instanceof FinancialCommandError) return reply.code(error.statusCode).send({ error: error.message });
      throw error;
    }

    const original = await app.prisma.facture.findFirst({
      where: { id: request.params.id, userId },
      include: { lines: { orderBy: { id: "asc" as const } } },
    });
    if (!original) return notFound(reply, "Facture");
    if (original.kind === "CREDIT_NOTE") {
      return reply.code(400).send({ error: "Un avoir ne peut pas être corrigé par un avoir." });
    }
    if (!original.issuedAt) {
      return reply.code(400).send({ error: "Cette facture est encore en brouillon : modifie-la directement." });
    }

    const creditedLines = body.lines?.length
      ? (await resolveLinesAndTotal(app.prisma, userId, body.lines)).lines.map((l) => ({ ...l, unitPriceCts: -Math.abs(l.unitPriceCts) }))
      : original.lines.map((l) => ({
          label: l.label,
          description: l.description,
          quantityMilli: l.quantityMilli,
          unitPriceCts: -Math.abs(l.unitPriceCts),
          unit: l.unit,
          vatRateCode: l.vatRateCode,
          vatRatePpm: l.vatRatePpm,
        }));

    const amountCts = computeVatTotals(creditedLines).totalCts;
    if (amountCts >= 0) {
      return reply.code(400).send({ error: "Le montant de l'avoir doit être strictement négatif." });
    }
    if (Math.abs(amountCts) > original.amountCts) {
      return reply.code(400).send({ error: "L'avoir ne peut pas dépasser le montant de la facture d'origine." });
    }

    try {
      const reservation = await reserveCreditNote(app.prisma, {
        userId,
        originalId: original.id,
        idempotencyKey,
        amountCts,
        lines: creditedLines,
        reason: body.reason,
      });
      if (!reservation) return notFound(reply, "Facture");

      const issued = await issue(userId, reservation.credit.id, "system") ?? reservation.credit;
      const finalizedOriginal = await finalizeCreditedInvoice(app.prisma, userId, original.id);
      const refreshedOriginal = await app.prisma.facture.findFirst({ where: { id: original.id, userId }, include: includeRelations });
      const originalStatus = finalizedOriginal?.status === "CANCELLED" ? statusLabel("facture", finalizedOriginal.status) : null;

      return created(reply, {
        avoir: serializeFactureWithRelations(issued),
        originalId: original.id,
        original: refreshedOriginal ? serializeFactureWithRelations(refreshedOriginal) : null,
        originalStatus,
        originalVersion: finalizedOriginal?.version ?? original.version,
      });
    } catch (error) {
      if (error instanceof IssueValidationError) {
        return reply.code(422).send({ error: error.message, issues: error.issues });
      }
      if (error instanceof DocumentNumberCollisionError) {
        return reply.code(409).send({ error: "Impossible de créer l'avoir. Un numéro existe déjà, réessaie." });
      }
      if (error instanceof PdfServiceError) {
        request.log.error({ err: error }, "Avoir : rendu PDF en échec");
        return reply.code(502).send({ error: "Création de l'avoir impossible : le service PDF ne répond pas. Réessaie." });
      }
      if (error instanceof FinancialCommandError) return reply.code(error.statusCode).send({ error: error.message });
      if (error instanceof InvalidStatusTransitionError || error instanceof ConcurrentDocumentUpdateError) {
        return reply.code(409).send({ error: error.message });
      }
      return prismaError(reply, error);
    }
  });

  app.post<{ Params: IdParams; Body: any }>("/:id/send", { schema: { body: sendBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const facture = await app.prisma.facture.findFirst({
      where: { id: request.params.id, userId },
      include: includeRelations,
    });
    if (!facture) return notFound(reply, "Facture");
    if (!facture.issuedAt) {
      return reply.code(409).send({
        error: "Cette facture doit être émise explicitement avant l'envoi de l'email.",
      });
    }

    let idempotencyKey: string;
    try {
      idempotencyKey = parseEmailIdempotencyKey(request.headers["idempotency-key"]);
    } catch (error) {
      if (error instanceof SendDocumentError) return reply.code(error.statusCode).send({ error: error.message });
      throw error;
    }

    let pdf: Buffer;
    try {
      const artifact = await app.prisma.factureArtifact.findFirst({
        where: { factureId: facture.id },
        select: { pdf: true },
      });
      if (!artifact) {
        request.log.error({ factureId: facture.id }, "Facture émise sans artefact PDF");
        return reply.code(500).send({ error: "L'artefact PDF émis est introuvable. Contactez le support." });
      }
      pdf = Buffer.from(artifact.pdf);
    } catch (error) {
      return prismaError(reply, error);
    }

    const user = await app.prisma.user.findUnique({ where: { id: userId } });

    const publicToken = derivePublicToken(config.publicLinkSecret, { userId, docType: "facture", docId: facture.id, idempotencyKey });

    try {
      const { record, sent } = await sendDocumentEmail(app.prisma, userId, mailer, {
        docType: "facture",
        doc: { id: facture.id, number: facture.number, amountCts: facture.amountCts, currency: facture.currency, payment: facture.payment },
        emitter: user ?? {},
        client: facture.client ?? {},
        pdf,
        publicUrl: publicDocumentUrl(config.frontendUrl, publicToken),
        publicAccess: { tokenHash: hashPublicToken(publicToken) },
        idempotencyKey,
        body: request.body as SendBody,
      });

      // Livraison échouée : la facture est déjà émise (artifact figé) mais on ne
      // la fait pas passer à SENT. Réponse 200, record.status = "failed".
      let updated = facture;
      if (sent && facture.status === "ISSUED") {
        await transitionDocumentStatus(app.prisma, { userId, kind: "facture", id: facture.id, to: "SENT", source: "system" });
        updated = await app.prisma.facture.findFirst({ where: { id: facture.id, userId }, include: includeRelations }) ?? facture;
      }
      return { email: serializeEmail(record), facture: serializeFactureWithRelations(updated) };
    } catch (error) {
      if (error instanceof SendDocumentError) {
        return reply.code(error.statusCode).send({ error: error.message });
      }
      return prismaError(reply, error);
    }
  });

  app.get<{ Params: IdParams }>("/:id/emails", async (request, reply) => {
    const { userId } = request.user;
    const facture = await app.prisma.facture.findFirst({ where: { id: request.params.id, userId }, select: { id: true } });
    if (!facture) return notFound(reply, "Facture");
    const emails = await app.prisma.emailMessage.findMany({
      where: { factureId: facture.id, userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return emails.map(serializeEmail);
  });

  app.get<{ Params: IdParams }>("/:id/timeline", async (request, reply) => {
    const { userId } = request.user;
    const facture = await app.prisma.facture.findFirst({ where: { id: request.params.id, userId }, select: { id: true } });
    if (!facture) return notFound(reply, "Facture");
    const events = await app.prisma.documentEvent.findMany({
      where: { factureId: facture.id, userId },
      orderBy: { occurredAt: "asc" },
      take: 100,
    });
    return serializeTimeline(events, "facture");
  });

  // Résumé des relances (tenant courant) : à relancer / envoyées / en erreur.
  app.get("/reminders/summary", async (request) => {
    const { userId } = request.user;
    const now = new Date();
    const [user, candidates, sentCount, failedCount] = await Promise.all([
      app.prisma.user.findUnique({ where: { id: userId }, select: { remindersEnabled: true } }),
      app.prisma.facture.findMany({
        where: { userId, kind: "INVOICE", status: { in: ["SENT", "OVERDUE"] }, dueDate: { lt: now } },
        select: { status: true, dueDate: true, reminders: { select: { stage: true, status: true } } },
      }),
      app.prisma.reminder.count({ where: { userId, status: "sent" } }),
      app.prisma.reminder.count({ where: { userId, status: "failed" } }),
    ]);

    const toRemind = candidates.filter((f: any) => {
      const sentStages = f.reminders.filter((r: any) => r.status === "sent").map((r: any) => r.stage);
      return evaluateReminder({ status: f.status, dueDate: f.dueDate, now, sentStages }).eligible;
    }).length;

    return {
      remindersEnabled: user?.remindersEnabled ?? false,
      overdue: candidates.length,
      toRemind,
      sent: sentCount,
      failed: failedCount,
    };
  });
  };
}

export const factureRoutes = makeFactureRoutes();

