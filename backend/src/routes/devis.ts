import type { Prisma } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";
import { serializeDevis } from "../utils/serialization.js";

type IdParams = { id: string };

type DevisBody = {
  number: string;
  status: string;
  amount: number;
  date?: string | null;
  selectedOptions?: Prisma.InputJsonValue;
  clientId: string;
  templateId: string;
};

const devisBodySchema = {
  type: "object",
  required: ["number", "status", "amount", "clientId", "templateId"],
  additionalProperties: false,
  properties: {
    number: { type: "string", minLength: 1 },
    status: { type: "string", minLength: 1 },
    amount: { type: "number" },
    date: { type: ["string", "null"] },
    selectedOptions: {},
    clientId: { type: "string", minLength: 1 },
    templateId: { type: "string", minLength: 1 },
  },
};

const includeRelations = {
  client: true,
  template: {
    include: {
      lines: { orderBy: { id: "asc" as const } },
    },
  },
};

export const devisRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async (request) => {
    const userId = request.user.userId;
    const devis = await app.prisma.devis.findMany({
      where: { userId },
      include: includeRelations,
      orderBy: { createdAt: "desc" },
    });
    return devis.map(serializeDevis);
  });

  app.post("/", { schema: { body: devisBodySchema } }, async (request, reply) => {
    const userId = request.user.userId;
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
          selectedOptions: body.selectedOptions ?? [],
          clientId: body.clientId,
          templateId: body.templateId,
          userId,
        },
        include: includeRelations,
      });
      return created(reply, serializeDevis(devis));
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const userId = request.user.userId;
    const devis = await app.prisma.devis.findFirst({
      where: { id: request.params.id, userId },
      include: includeRelations,
    });
    return devis ? serializeDevis(devis) : notFound(reply, "Devis");
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: devisBodySchema } }, async (request, reply) => {
    const userId = request.user.userId;
    const body = request.body as DevisBody;
    if (body.amount <= 0) {
      return reply.code(400).send({ error: "Amount must be greater than 0" });
    }
    try {
      const existing = await app.prisma.devis.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Devis");

      const devis = await app.prisma.devis.update({
        where: { id: request.params.id },
        data: {
          number: body.number,
          status: body.status,
          amount: body.amount,
          date: body.date,
          selectedOptions: body.selectedOptions ?? [],
          clientId: body.clientId,
          templateId: body.templateId,
        },
        include: includeRelations,
      });
      return serializeDevis(devis);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    const userId = request.user.userId;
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
