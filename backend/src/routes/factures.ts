import { issuedCreditSelection } from "../domain/invoiceBalance.js";
import type { FastifyPluginAsync } from "fastify";
import { invoiceDisplayStatusWhere } from "../domain/followUp.js";
import { created, notFound, prismaError } from "../utils/http.js";
import { createMailer, type Mailer } from "../services/mailer.js";
import { parseEmailIdempotencyKey, sendDocumentEmail, SendDocumentError, sendErrorBody } from "../domain/sendDocument.js";
import { deliverySelection } from "../domain/deliveryIssue.js";
import { serializeDevis, serializeFacture, serializeEmail } from "../utils/serialization.js";
import { uniqueConstraintFields } from "../utils/documentNumbers.js";
import { acceptedStatusInputs, InvalidStatusTransitionError, parseStatus, statusLabel } from "../domain/status.js";
import { ConcurrentDocumentUpdateError, transitionDocumentStatus, transitionManyDocumentStatuses } from "../domain/statusCommands.js";
import { resolveDocumentLines as resolveLinesAndTotal } from "../domain/draftDocuments.js";
import { deliverInvoiceEmail, InvoiceArtifactMissingError } from "../services/documentDelivery.js";
import { assignVatRates, computeVatTotals } from "../domain/vat.js";
import { TEXT_LIMITS } from "../domain/limits.js";
import { documentPdfSettingsSchema, lineInputSchema, previewClientSchema, previewLineSchema, previewSettingsSchema } from "../utils/inputSchemas.js";
import { packFor } from "../countries/index.js";
import { IssueInProgressError, IssueValidationError, issueFactureIfNeeded, type IssuanceSource } from "../domain/issuance.js";
import { formatDocumentDate } from "../domain/documentDate.js";
import { DUE_MODES, parseDueMode, resolveDue } from "../domain/dueTerms.js";
import { recordDocumentEvent, serializeTimeline } from "../domain/documentEvents.js";
import { evaluateReminder } from "../domain/reminderPolicy.js";
import { derivePublicToken, hashPublicToken, publicDocumentUrl } from "../domain/publicToken.js";
import { config } from "../config.js";
import { generateDocumentPdf, generateDocumentPdfPreview, PdfDocumentNotFoundError, pdfFailureResponse, PdfServiceError, type PdfPreviewInput } from "../services/pdfService.js";
import { DOCUMENT_CURRENCIES, normalizeDocumentCurrency } from "../domain/currency.js";
import { cursorWhere, decodeCursor, InvalidCursorError, pageDirection, pageQuerySchema, pageResult, type PageQuery } from "../utils/pagination.js";
import { FinancialCommandError, parseFinancialCommandKey, recordFullPayment } from "../domain/payments.js";
import { finalizeCreditedInvoice, reserveCreditNote } from "../domain/credits.js";
import { inlinePdfDisposition } from "../domain/documentFile.js";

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
  // Devise du brouillon. Absente : celle du compte à la création, inchangée
  // à l'enregistrement. Une facture créée depuis un devis garde la devise du
  // devis, quoi qu'envoie le navigateur.
  currency?: string | null;
  lines: LineInput[];
  pdfSettings?: any;
};

type FactureStatusBody = {
  status: string;
  expectedVersion?: number;
};

const VALID_FACTURE_STATUSES = acceptedStatusInputs("facture");

const factureBodySchema = {
  type: "object",
  required: ["status", "amount", "clientId", "lines"],
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: VALID_FACTURE_STATUSES },
    version: { type: "integer", minimum: 0 },
    amount: { type: "number", minimum: 0 },
    date: { type: ["string", "null"], maxLength: TEXT_LIMITS.dateText },
    due: { type: ["string", "null"], maxLength: TEXT_LIMITS.dueText },
    dueDate: { type: ["string", "null"], maxLength: TEXT_LIMITS.dateText },
    dueMode: { type: ["string", "null"], enum: [...DUE_MODES, null] },
    dueDays: { type: ["integer", "null"], minimum: 0, maximum: 3650 },
    paidAt: { type: ["string", "null"], maxLength: TEXT_LIMITS.dateText },
    paymentMethod: { type: ["string", "null"], maxLength: TEXT_LIMITS.paymentMethod },
    payment: { type: ["string", "null"], maxLength: TEXT_LIMITS.paymentTerms },
    legal: { type: ["string", "null"], maxLength: TEXT_LIMITS.legalMentions },
    subtitle: { type: ["string", "null"], maxLength: TEXT_LIMITS.subtitle },
    showSubtitle: { type: "boolean" },
    clientId: { type: "string", minLength: 1, maxLength: TEXT_LIMITS.id },
    devisId: { type: ["string", "null"], maxLength: TEXT_LIMITS.id },
    currency: { type: ["string", "null"], enum: [...DOCUMENT_CURRENCIES, null] },
    lines: { type: "array", items: lineInputSchema, minItems: 1, maxItems: 100 },
    pdfSettings: documentPdfSettingsSchema,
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
  relatedFacture: { select: { number: true } },
  client: true,
  lines: { orderBy: { id: "asc" as const } },
  ...deliverySelection,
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
    number: { type: ["string", "null"], maxLength: TEXT_LIMITS.documentNumber },
    currency: { type: ["string", "null"], enum: ["CHF", "EUR", "USD", "GBP", null] },
    date: { type: ["string", "null"], maxLength: TEXT_LIMITS.dateText },
    payment: { type: ["string", "null"], maxLength: TEXT_LIMITS.paymentTerms },
    legal: { type: ["string", "null"], maxLength: TEXT_LIMITS.legalMentions },
    subtitle: { type: ["string", "null"], maxLength: TEXT_LIMITS.subtitle },
    showSubtitle: { type: "boolean" },
    amount: { type: "number" },
    due: { type: ["string", "null"], maxLength: TEXT_LIMITS.dueText },
    dueDate: { type: ["string", "null"], maxLength: TEXT_LIMITS.dateText },
    sourceQuote: { type: ["string", "null"], maxLength: TEXT_LIMITS.documentNumber },
    theme: { type: "string", maxLength: TEXT_LIMITS.shortCode },
    client: previewClientSchema,
    lines: { type: "array", items: previewLineSchema, maxItems: 100 },
    settings: previewSettingsSchema,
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

  const issue = (userId: string, factureId: string, source: "user" | "system" = "user", expectedVersion?: number) =>
    issueFactureIfNeeded(app.prisma, userId, factureId, (snapshot) => renderFor(app, userId, factureId, snapshot), source, expectedVersion);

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
      const facture = await app.prisma.facture.create({
        data: {
          // Un brouillon n'a pas de numéro : il est attribué à l'émission,
          // dans la transaction qui fige la facture (issuance.ts, MET-03).
          number: null,
          // Invariant absolu : création et autosave restent des brouillons.
          // L'émission passe exclusivement par POST /:id/issue.
          status: "DRAFT",
          amountCts,
          currency: sourceDevis?.currency ?? (body.currency ? normalizeDocumentCurrency(body.currency) : profileCurrency),
          // La date d'une facture est posée par le serveur, jamais par le
          // navigateur : le jour de travail pour un brouillon, puis le
          // jour d'émission (issuance.ts). `date` en est l'écriture affichée.
          date: formatDocumentDate(factureIssueDate),
          issueDate: factureIssueDate,
          // Échéance provisoire, recalculée à l'émission.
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
      });
      await recordDocumentEvent(app.prisma, { userId, docType: "facture", docId: facture.id, type: "CREATED", source: "system" });
      return created(reply, serializeFactureWithRelations(facture));
    } catch (error) {
      if (error instanceof IssueValidationError) {
        return reply.code(422).send({ error: error.message, issues: error.issues });
      }
      if (uniqueConstraintFields(error).includes("devisId")) {
        request.log.warn({ err: error, code: "P2002", target: uniqueConstraintFields(error) }, "Prisma unique constraint violation");
        return reply.code(409).send({ error: "Ce devis a déjà été converti en facture." });
      }
      return prismaError(reply, error, { log: request.log });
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

  app.post<{ Params: IdParams }>("/:id/issue", {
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
      const facture = await issue(userId, request.params.id, "user", body.expectedVersion);
      if (!facture) return notFound(reply, "Facture");
      return serializeFactureWithRelations(facture);
    } catch (error) {
      // La facture a été enregistrée ailleurs depuis la version que l'écran
      // connaît : rien n'est émis, l'utilisateur recharge et relit.
      if (error instanceof ConcurrentDocumentUpdateError) {
        return reply.code(409).send({ error: error.message, code: "VERSION_CONFLICT" });
      }
      if (error instanceof IssueInProgressError) {
        return reply.header("Retry-After", String(error.retryAfterSeconds)).code(409).send({ error: error.message });
      }
      if (error instanceof IssueValidationError) {
        return reply.code(422).send({ error: error.message, issues: error.issues });
      }
      if (error instanceof PdfServiceError) {
        request.log.error({ err: error }, "Émission impossible : rendu PDF en échec");
        const failure = pdfFailureResponse(error, "Émission impossible : le service PDF ne répond pas. Réessaie.");
        return reply.code(failure.statusCode).send(failure.body);
      }
      return prismaError(reply, error);
    }
  });

  app.get<{ Params: IdParams; Querystring: { theme?: string } }>("/:id/pdf", async (request, reply) => {
    const { userId } = request.user;

    const artifact = await app.prisma.factureArtifact.findFirst({
      where: { factureId: request.params.id, facture: { userId } },
      include: { facture: { select: { number: true, kind: true } } },
    });
    if (artifact) {
      return reply
        .header("Content-Type", "application/pdf")
        .header("Content-Disposition", inlinePdfDisposition({ docType: "facture", kind: artifact.facture.kind, number: artifact.facture.number }))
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
        const failure = pdfFailureResponse(error, "Génération du PDF indisponible. Réessaie plus tard.");
        return reply.code(failure.statusCode).send(failure.body);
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
        const failure = pdfFailureResponse(error, "Aperçu PDF indisponible. Réessaie plus tard.");
        return reply.code(failure.statusCode).send(failure.body);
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

      // Devise du brouillon : celle du devis source s'il y en a un (devise
      // du contrat), sinon celle que l'éditeur envoie, sinon inchangée. Un
      // avoir garde toujours la devise de sa facture.
      let currency: string | undefined = existing.kind === "INVOICE" && body.currency
        ? normalizeDocumentCurrency(body.currency)
        : undefined;
      if (body.devisId) {
        const sourceDevis = await app.prisma.devis.findFirst({
          where: { id: body.devisId, userId },
          include: { facture: { select: { id: true } } },
        });
        if (!sourceDevis) return reply.code(400).send({ error: "Devis not found" });
        if (sourceDevis.clientId !== body.clientId) {
          return reply.code(400).send({ error: "Le client de la facture doit correspondre au devis source." });
        }
        currency = sourceDevis.currency;
        // Un brouillon déjà lié garde son lien ; seul un nouveau lien exige
        // un devis accepté.
        if (body.devisId !== existing.devisId && sourceDevis.status !== "ACCEPTED") {
          return reply.code(409).send({ error: NOT_ACCEPTED_SOURCE_MESSAGE });
        }
        if (sourceDevis.facture && sourceDevis.facture.id !== existing.id) {
          return reply.code(409).send({ error: "Ce devis a déjà été converti en facture." });
        }
      }

      // Un brouillon est daté du jour où il est enregistré : c'est la date
      // qu'il porterait s'il était émis maintenant. L'émission la fixe.
      const workingDate = new Date();
      const facture = await app.prisma.$transaction(async (tx) => {
        const changed = await tx.facture.updateMany({
          where: { id: existing.id, userId, version: body.version, issuedAt: null, issuanceToken: null },
          data: {
            // Une mise à jour de contenu ne peut jamais être un raccourci vers
            // l'émission ou le paiement.
            status: "DRAFT",
            version: { increment: 1 },
            amountCts,
            date: formatDocumentDate(workingDate),
            issueDate: workingDate,
            ...resolveDueFields(body, workingDate),
            paidAt: null,
            paymentMethod: null,
            payment: body.payment,
            legal: body.legal,
            subtitle: body.subtitle,
            showSubtitle: body.showSubtitle,
            clientId: body.clientId,
            devisId: body.devisId,
            ...(currency ? { currency } : {}),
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

      const issuedCredit = await issue(userId, reservation.credit.id, "system") ?? reservation.credit;
      // Relu avec ses relations : l'avoir renvoyé nomme sa facture d'origine
      // (texte de l'e-mail d'envoi, MAIL-03).
      const issued = await app.prisma.facture.findFirst({ where: { id: issuedCredit.id, userId }, include: includeRelations }) ?? issuedCredit;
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
      if (error instanceof PdfServiceError) {
        request.log.error({ err: error }, "Avoir : rendu PDF en échec");
        const failure = pdfFailureResponse(error, "Création de l'avoir impossible : le service PDF ne répond pas. Réessaie.");
        return reply.code(failure.statusCode).send(failure.body);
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
      if (error instanceof SendDocumentError) return reply.code(error.statusCode).send(sendErrorBody(error));
      throw error;
    }

    try {
      const { record } = await deliverInvoiceEmail({ prisma: app.prisma, mailer }, userId, facture, idempotencyKey, request.body as SendBody);
      // Toujours relue : le statut a pu avancer, et un renvoi réussi efface le
      // repère « non remis » (il se déduit du dernier e-mail parti).
      const updated = await app.prisma.facture.findFirst({ where: { id: facture.id, userId }, include: includeRelations }) ?? facture;
      return { email: serializeEmail(record), facture: serializeFactureWithRelations(updated) };
    } catch (error) {
      if (error instanceof InvoiceArtifactMissingError) {
        request.log.error({ factureId: facture.id }, "Facture émise sans artefact PDF");
        return reply.code(500).send({ error: error.message });
      }
      if (error instanceof SendDocumentError) {
        return reply.code(error.statusCode).send(sendErrorBody(error));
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

