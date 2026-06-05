import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";
import { serializeDevis, serializeFacture } from "../utils/serialization.js";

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
  payment?: string | null;
  legal?: string | null;
  clientId: string;
  devisId?: string | null;
  lines?: LineInput[];
};

const lineInputSchema = {
  type: "object",
  required: ["label", "quantity", "unitPrice"],
  additionalProperties: false,
  properties: {
    label: { type: "string", minLength: 1 },
    description: { type: ["string", "null"] },
    quantity: { type: "number" },
    unitPrice: { type: "number" },
  },
};

const factureBodySchema = {
  type: "object",
  required: ["status", "amount", "clientId"],
  additionalProperties: false,
  properties: {
    status: { type: "string", minLength: 1 },
    amount: { type: "number" },
    date: { type: ["string", "null"] },
    due: { type: ["string", "null"] },
    payment: { type: ["string", "null"] },
    legal: { type: ["string", "null"] },
    clientId: { type: "string", minLength: 1 },
    devisId: { type: ["string", "null"] },
    lines: { type: "array", items: lineInputSchema },
  },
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

const includeRelations = {
  client: true,
  lines: { orderBy: { id: "asc" as const } },
  devis: {
    include: {
      lines: { orderBy: { id: "asc" as const } },
    },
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

    if (body.amount <= 0) {
      return reply.code(400).send({ error: "Amount must be greater than 0" });
    }

    if (body.devisId) {
      const existing = await app.prisma.facture.findUnique({
        where: { devisId: body.devisId },
      });
      if (existing) {
        return reply.code(409).send({ error: "This devis has already been converted to a facture" });
      }
    }

    try {
      const number = await nextNumber(app.prisma.facture, userId, "F");
      const facture = await app.prisma.facture.create({
        data: {
          number,
          status: body.status,
          amount: body.amount,
          date: body.date,
          due: body.due,
          payment: body.payment,
          legal: body.legal,
          clientId: body.clientId,
          devisId: body.devisId,
          userId,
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
      return created(reply, serializeFactureWithRelations(facture));
    } catch (error) {
      return prismaError(reply, error);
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

  app.put<{ Params: IdParams }>("/:id", { schema: { body: factureBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as FactureBody;

    if (body.amount <= 0) {
      return reply.code(400).send({ error: "Amount must be greater than 0" });
    }

    try {
      const existing = await app.prisma.facture.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Facture");

      if (body.devisId && body.devisId !== existing.devisId) {
        const conflict = await app.prisma.facture.findUnique({
          where: { devisId: body.devisId },
        });
        if (conflict) {
          return reply.code(409).send({ error: "This devis has already been converted to a facture" });
        }
      }

      const facture = await app.prisma.$transaction(async (tx) => {
        if (body.lines) {
          await tx.factureLine.deleteMany({ where: { factureId: request.params.id } });
        }

        return tx.facture.update({
          where: { id: request.params.id },
          data: {
            status: body.status,
            amount: body.amount,
            date: body.date,
            due: body.due,
            payment: body.payment,
            legal: body.legal,
            clientId: body.clientId,
            devisId: body.devisId,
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

      return serializeFactureWithRelations(facture);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    const { userId } = request.user;
    try {
      const existing = await app.prisma.facture.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Facture");

      await app.prisma.facture.delete({ where: { id: request.params.id } });
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });
};
