import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";
import { serializeDevis } from "../utils/serialization.js";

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
    clientId: { type: "string", minLength: 1 },
    lines: { type: "array", items: lineInputSchema },
    pdfSettings: { type: ["object", "null"] },
  },
};

const includeRelations = {
  client: true,
  lines: { orderBy: { id: "asc" as const } },
};

async function nextNumber(prisma: any, userId: string, prefix: string): Promise<string> {
  const year = new Date().getFullYear();
  const fullPrefix = `${prefix}-${year}-`;
  const latest = await prisma.findFirst({
    where: { userId, number: { startsWith: fullPrefix } },
    orderBy: { number: "desc" },
    select: { number: true },
  });
  const lastNum = latest ? parseInt(latest.number.slice(fullPrefix.length), 10) || 0 : 0;
  return fullPrefix + String(lastNum + 1).padStart(4, "0");
}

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

  app.post("/", { schema: { body: devisBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as DevisBody;
    if (!Number.isFinite(body.amount) || body.amount <= 0) {
      return reply.code(400).send({ error: "Amount must be a positive number" });
    }
    const client = await app.prisma.client.findFirst({ where: { id: body.clientId, userId } });
    if (!client) return reply.code(400).send({ error: "Client not found" });
    try {
      const number = await nextNumber(app.prisma.devis, userId, "D");
      const devis = await app.prisma.devis.create({
        data: {
          number,
          status: body.status,
          amount: body.amount,
          date: body.date,
          payment: body.payment,
          legal: body.legal,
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
      });
      return created(reply, serializeDevis(devis));
    } catch (error) {
      return prismaError(reply, error);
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
