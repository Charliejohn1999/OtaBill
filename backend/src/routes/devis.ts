import type { FastifyPluginAsync } from "fastify";
import { config } from "../config.js";
import { created, notFound, prismaError } from "../utils/http.js";
import { serializeDevis, serializeFacture } from "../utils/serialization.js";
import { createWithDocumentNumber, DocumentNumberCollisionError } from "../utils/documentNumbers.js";
import { ensureShareToken, shareUrl } from "../utils/tokens.js";
import { sendDocumentByEmail } from "../services/documentEmail.js";

const sendBodySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    message: { type: ["string", "null"], maxLength: 2000 },
  },
};

type IdParams = { id: string };

type LineInput = {
  label: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
};

type DevisBody = {
  status: string;
  amount: number;
  date?: string | null;
  payment?: string | null;
  legal?: string | null;
  subtitle?: string | null;
  showSubtitle?: boolean;
  clientId: string;
  lines?: LineInput[];
  pdfSettings?: any;
};

const lineInputSchema = {
  type: "object",
  required: ["label", "quantity", "unitPrice"],
  additionalProperties: false,
  properties: {
    label: { type: "string", minLength: 1 },
    description: { type: ["string", "null"] },
    quantity: { type: "number", exclusiveMinimum: 0 },
    unitPrice: { type: "number", minimum: 0 },
  },
};

const devisBodySchema = {
  type: "object",
  required: ["status", "amount", "clientId"],
  additionalProperties: false,
  properties: {
    status: { type: "string", minLength: 1 },
    amount: { type: "number" },
    date: { type: ["string", "null"] },
    payment: { type: ["string", "null"] },
    legal: { type: ["string", "null"] },
    subtitle: { type: ["string", "null"] },
    showSubtitle: { type: "boolean" },
    clientId: { type: "string", minLength: 1 },
    lines: { type: "array", items: lineInputSchema },
    pdfSettings: { type: ["object", "null"] },
  },
};

const includeRelations = {
  client: true,
  lines: { orderBy: { id: "asc" as const } },
};

export const devisRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async (request) => {
    const { userId } = request.user;
    const devis = await app.prisma.devis.findMany({
      where: { userId },
      include: includeRelations,
      orderBy: { createdAt: "desc" },
    });
    return devis.map(serializeDevis);
  });

  app.post<{ Params: IdParams }>("/:id/share", async (request, reply) => {
    const { userId } = request.user;
    const devis = await app.prisma.devis.findFirst({ where: { id: request.params.id, userId } });
    if (!devis) return notFound(reply, "Devis");
    const token = await ensureShareToken(app.prisma.devis as any, devis);
    return { token, url: shareUrl(config.appBaseUrl, token) };
  });

  app.post<{ Params: IdParams; Body: { message?: string | null } }>("/:id/send", { schema: { body: sendBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const devis = await app.prisma.devis.findFirst({
      where: { id: request.params.id, userId },
      include: { client: true },
    });
    if (!devis) return notFound(reply, "Devis");

    const user = await app.prisma.user.findUnique({ where: { id: userId } });
    if (!user) return reply.code(401).send({ error: "Non authentifié." });

    const result = await sendDocumentByEmail({
      prisma: app.prisma,
      kind: "devis",
      doc: devis,
      client: devis.client,
      user,
      message: request.body?.message ?? null,
      log: request.log,
    });
    if (!result.ok) return reply.code(result.notConfigured ? 503 : 400).send({ error: result.error });

    const updated = await app.prisma.devis.update({
      where: { id: devis.id },
      data: {
        sentAt: new Date(),
        ...(devis.status === "brouillon" ? { status: "envoyé" } : {}),
      },
      include: includeRelations,
    });
    return { ok: true, link: result.link, devis: serializeDevis(updated) };
  });

  app.post("/", { schema: { body: devisBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as DevisBody;
    if (!Number.isFinite(body.amount) || body.amount <= 0) {
      return reply.code(400).send({ error: "Amount must be a positive number" });
    }
    const client = await app.prisma.client.findFirst({ where: { id: body.clientId, userId } });
    if (!client) return reply.code(400).send({ error: "Client not found" });
    try {
      const devis = await createWithDocumentNumber({
        delegate: app.prisma.devis,
        userId,
        prefix: "D",
        log: request.log,
        create: (number) => app.prisma.devis.create({
          data: {
            number,
            status: body.status,
            amount: body.amount,
            date: body.date,
            payment: body.payment,
            legal: body.legal,
            subtitle: body.subtitle ?? null,
            showSubtitle: body.showSubtitle ?? false,
            clientId: body.clientId,
            userId,
            pdfSettings: body.pdfSettings ?? null,
            lines: body.lines?.length
              ? {
                  create: body.lines.map((l) => ({
                    label: l.label,
                    description: l.description,
                    quantity: l.quantity,
                    unitPrice: l.unitPrice,
                  })),
                }
              : undefined,
          },
          include: includeRelations,
        }),
      });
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

  app.put<{ Params: IdParams }>("/:id", { schema: { body: devisBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as DevisBody;
    if (!Number.isFinite(body.amount) || body.amount <= 0) {
      return reply.code(400).send({ error: "Amount must be a positive number" });
    }
    try {
      const existing = await app.prisma.devis.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Devis");

      const devis = await app.prisma.$transaction(async (tx) => {
        if (body.lines) {
          await tx.devisLine.deleteMany({ where: { devisId: existing.id } });
        }

        return tx.devis.update({
          where: { id: existing.id },
          data: {
            status: body.status,
            amount: body.amount,
            date: body.date,
            payment: body.payment,
            legal: body.legal,
            subtitle: body.subtitle,
            showSubtitle: body.showSubtitle,
            clientId: body.clientId,
            pdfSettings: body.pdfSettings,
            lines: body.lines
              ? {
                  create: body.lines.map((l) => ({
                    label: l.label,
                    description: l.description,
                    quantity: l.quantity,
                    unitPrice: l.unitPrice,
                  })),
                }
              : undefined,
          },
          include: includeRelations,
        });
      });

      return serializeDevis(devis);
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
          status: { type: "string", minLength: 1 },
        },
      },
    },
  }, async (request, reply) => {
    const { userId } = request.user;
    const { ids, status } = request.body as { ids: string[]; status: string };

    try {
      const result = await app.prisma.devis.updateMany({
        where: { id: { in: ids }, userId },
        data: { status },
      });

      const updated = await app.prisma.devis.findMany({
        where: { id: { in: ids }, userId },
        include: includeRelations,
        orderBy: { createdAt: "desc" },
      });

      return { updated: updated.map(serializeDevis), count: result.count };
    } catch (error) {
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
  }, async (request, reply) => {
    const { userId } = request.user;
    const { ids } = request.body as { ids: string[] };

    const devisList = await app.prisma.devis.findMany({
      where: { id: { in: ids }, userId },
      include: { ...includeRelations, facture: { select: { id: true } } },
    });

    const results: Array<{ devisId: string; devisNumber: string; success: boolean; error?: string; facture?: any }> = [];

    for (const d of devisList) {
      if (d.status !== "accepté") {
        results.push({ devisId: d.id, devisNumber: d.number, success: false, error: `Statut "${d.status}" — seuls les devis acceptés peuvent être convertis` });
        continue;
      }
      if ((d as any).facture) {
        results.push({ devisId: d.id, devisNumber: d.number, success: false, error: "Ce devis est déjà lié à une facture" });
        continue;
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
              status: "brouillon",
              amount: d.amount,
              date: d.date,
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
                      quantity: l.quantity,
                      unitPrice: l.unitPrice,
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
            : error.message || "Erreur inconnue",
        });
      }
    }

    const notFound = ids.filter(id => !devisList.some(d => d.id === id));
    for (const id of notFound) {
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
  }, async (request, reply) => {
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
};
