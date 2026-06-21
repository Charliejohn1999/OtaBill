import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";
import { serializeDevis, serializeFacture } from "../utils/serialization.js";
import { createWithDocumentNumber, DocumentNumberCollisionError, uniqueConstraintFields } from "../utils/documentNumbers.js";
import { generateDocumentPdf, generateDocumentPdfPreview, PdfDocumentNotFoundError, PdfServiceError, type PdfPreviewInput } from "../services/pdfService.js";

type IdParams = { id: string };

type LineInput = {
  label: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
};

type FactureBody = {
  status: string;
  amount: number;
  date?: string | null;
  due?: string | null;
  dueDate?: string | null;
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
  paidAt?: string | null;
  paymentMethod?: string | null;
  dueDate?: string | null;
};

const VALID_FACTURE_STATUSES = ["brouillon", "envoyée", "envoyé", "payée", "payé", "impayé"];

// Immutabilité légale : une facture émise (tout statut sauf « brouillon ») ne
// peut plus être modifiée dans son contenu ni supprimée. La correction passe par
// un avoir. Seul le workflow de statut (PATCH /:id/status) reste autorisé.
function isFactureLocked(status: string) {
  return status !== "brouillon";
}

const lineInputSchema = {
  type: "object",
  required: ["label", "quantity", "unitPrice"],
  additionalProperties: false,
  properties: {
    label: { type: "string", minLength: 1, maxLength: 200 },
    description: { type: ["string", "null"], maxLength: 5000 },
    quantity: { type: "number", exclusiveMinimum: 0 },
    unitPrice: { type: "number", minimum: 0 },
  },
};

const factureBodySchema = {
  type: "object",
  required: ["status", "amount", "clientId", "lines"],
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: VALID_FACTURE_STATUSES },
    amount: { type: "number", minimum: 0 },
    date: { type: ["string", "null"] },
    due: { type: ["string", "null"] },
    dueDate: { type: ["string", "null"] },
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
    paidAt: { type: ["string", "null"] },
    paymentMethod: { type: ["string", "null"] },
    dueDate: { type: ["string", "null"] },
  },
};

function parseNullableDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeLines(lines: LineInput[]) {
  return lines.map((line) => ({
    label: line.label.trim(),
    description: line.description?.trim() || null,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
  }));
}

function amountFromLines(lines: LineInput[]) {
  const total = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  return Math.round(total * 100) / 100;
}

const includeRelations = {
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

export const factureRoutes: FastifyPluginAsync = async (app) => {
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
    const lines = normalizeLines(body.lines);
    const amount = amountFromLines(lines);

    if (!Number.isFinite(amount) || amount <= 0) {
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
      if (sourceDevis.facture) {
        return reply.code(409).send({ error: "Ce devis a déjà été converti en facture." });
      }
    }

    try {
      const facture = await createWithDocumentNumber({
        delegate: app.prisma.facture,
        userId,
        prefix: "F",
        log: request.log,
        create: (number) => app.prisma.facture.create({
          data: {
            number,
            status: body.status,
            amount,
            date: body.date,
            due: body.due,
            dueDate: parseNullableDate(body.dueDate),
            paidAt: parseNullableDate(body.paidAt),
            paymentMethod: body.paymentMethod,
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
      return created(reply, serializeFactureWithRelations(facture));
    } catch (error) {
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

  app.get<{ Params: IdParams; Querystring: { theme?: string } }>("/:id/pdf", async (request, reply) => {
    const { userId } = request.user;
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
      const existing = await app.prisma.facture.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Facture");

      const facture = await app.prisma.facture.update({
        where: { id: existing.id },
        data: {
          status: body.status,
          ...("paidAt" in body ? { paidAt: parseNullableDate(body.paidAt) } : {}),
          ...("paymentMethod" in body ? { paymentMethod: body.paymentMethod } : {}),
          ...("dueDate" in body ? { dueDate: parseNullableDate(body.dueDate) } : {}),
        },
        include: includeRelations,
      });

      return serializeFactureWithRelations(facture);
    } catch (error) {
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
          paidAt: { type: ["string", "null"] },
          paymentMethod: { type: ["string", "null"] },
        },
      },
    },
  }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as { ids: string[]; status: string; paidAt?: string | null; paymentMethod?: string | null };

    try {
      const data: any = { status: body.status };
      if ("paidAt" in body) data.paidAt = parseNullableDate(body.paidAt);
      if ("paymentMethod" in body) data.paymentMethod = body.paymentMethod;

      const result = await app.prisma.facture.updateMany({
        where: { id: { in: body.ids }, userId },
        data,
      });

      const updated = await app.prisma.facture.findMany({
        where: { id: { in: body.ids }, userId },
        include: includeRelations,
        orderBy: { createdAt: "desc" },
      });

      return { updated: updated.map(serializeFactureWithRelations), count: result.count };
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: factureBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as FactureBody;
    const lines = normalizeLines(body.lines);
    const amount = amountFromLines(lines);

    if (!Number.isFinite(amount) || amount <= 0) {
      return reply.code(400).send({ error: "Le montant de la facture doit être strictement positif." });
    }

    try {
      const existing = await app.prisma.facture.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Facture");

      if (isFactureLocked(existing.status)) {
        return reply.code(409).send({
          error: "Cette facture a été émise et ne peut plus être modifiée. Crée un avoir pour la corriger.",
        });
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
        if (sourceDevis.facture && sourceDevis.facture.id !== existing.id) {
          return reply.code(409).send({ error: "Ce devis a déjà été converti en facture." });
        }
      }

      const facture = await app.prisma.$transaction(async (tx) => {
        await tx.factureLine.deleteMany({ where: { factureId: existing.id } });

        return tx.facture.update({
          where: { id: existing.id },
          data: {
            status: body.status,
            amount,
            date: body.date,
            due: body.due,
            dueDate: parseNullableDate(body.dueDate),
            paidAt: parseNullableDate(body.paidAt),
            paymentMethod: body.paymentMethod,
            payment: body.payment,
            legal: body.legal,
            subtitle: body.subtitle,
            showSubtitle: body.showSubtitle,
            clientId: body.clientId,
            devisId: body.devisId,
            pdfSettings: body.pdfSettings,
            lines: { create: lines },
          },
          include: includeRelations,
        });
      });

      return serializeFactureWithRelations(facture);
    } catch (error) {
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
      select: { id: true, status: true },
    });

    // Seules les factures encore en brouillon peuvent être supprimées. Les
    // factures émises sont conservées (immutabilité légale) et comptées comme
    // ignorées.
    const toDelete = facturesList.filter((f) => !isFactureLocked(f.status)).map((f) => f.id);
    const skipped = facturesList.length - toDelete.length;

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
        select: { id: true, status: true },
      });
      if (!existing) return notFound(reply, "Facture");

      if (isFactureLocked(existing.status)) {
        return reply.code(409).send({
          error: "Cette facture a été émise et ne peut plus être supprimée. Crée un avoir pour l’annuler.",
        });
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
};
