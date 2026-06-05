import type { Prisma } from "@prisma/client";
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
  number: string;
  status: string;
  amount: number;
  date?: string | null;
  payment?: string | null;
  legal?: string | null;
  selectedOptions?: Prisma.InputJsonValue;
  clientId: string;
  templateId?: string | null;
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

const devisBodySchema = {
  type: "object",
  required: ["number", "status", "amount", "clientId"],
  additionalProperties: false,
  properties: {
    number: { type: "string", minLength: 1 },
    status: { type: "string", minLength: 1 },
    amount: { type: "number" },
    date: { type: ["string", "null"] },
    payment: { type: ["string", "null"] },
    legal: { type: ["string", "null"] },
    selectedOptions: {},
    clientId: { type: "string", minLength: 1 },
    templateId: { type: ["string", "null"] },
    lines: { type: "array", items: lineInputSchema },
  },
};

const includeRelations = {
  client: true,
  lines: { orderBy: { id: "asc" as const } },
  template: {
    include: {
      lines: { orderBy: { id: "asc" as const } },
    },
  },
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

  app.post("/", { schema: { body: devisBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as DevisBody;
    if (body.amount <= 0) {
      return reply.code(400).send({ error: "Amount must be greater than 0" });
    }
    try {
      const devis = await app.prisma.devis.create({
        data: {
          number: body.number,
          status: body.status,
          amount: body.amount,
          date: body.date,
          payment: body.payment,
          legal: body.legal,
          selectedOptions: body.selectedOptions ?? [],
          clientId: body.clientId,
          templateId: body.templateId || null,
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
    if (body.amount <= 0) {
      return reply.code(400).send({ error: "Amount must be greater than 0" });
    }
    try {
      const existing = await app.prisma.devis.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Devis");

      const devis = await app.prisma.$transaction(async (tx) => {
        if (body.lines) {
          await tx.devisLine.deleteMany({ where: { devisId: request.params.id } });
        }

        return tx.devis.update({
          where: { id: request.params.id },
          data: {
            number: body.number,
            status: body.status,
            amount: body.amount,
            date: body.date,
            payment: body.payment,
            legal: body.legal,
            selectedOptions: body.selectedOptions ?? [],
            clientId: body.clientId,
            templateId: body.templateId || null,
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
      });
      if (!existing) return notFound(reply, "Devis");

      await app.prisma.devis.delete({ where: { id: request.params.id } });
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });
};
