import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";
import { serializeDevis, serializeFacture } from "../utils/serialization.js";

type IdParams = { id: string };

type FactureBody = {
  number: string;
  status: string;
  amount: number;
  date?: string | null;
  due?: string | null;
  clientId: string;
  devisId?: string | null;
};

const factureBodySchema = {
  type: "object",
  required: ["number", "status", "amount", "clientId"],
  additionalProperties: false,
  properties: {
    number: { type: "string", minLength: 1 },
    status: { type: "string", minLength: 1 },
    amount: { type: "number" },
    date: { type: ["string", "null"] },
    due: { type: ["string", "null"] },
    clientId: { type: "string", minLength: 1 },
    devisId: { type: ["string", "null"] },
  },
};

const includeRelations = {
  client: true,
  devis: true,
};

function serializeFactureWithRelations<T extends Parameters<typeof serializeFacture>[0] & { devis?: Parameters<typeof serializeDevis>[0] | null }>(facture: T) {
  return {
    ...serializeFacture(facture),
    devis: facture.devis ? serializeDevis(facture.devis) : null,
  };
}

export const factureRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async (request) => {
    const userId = request.user.userId;
    const factures = await app.prisma.facture.findMany({
      where: { userId },
      include: includeRelations,
      orderBy: { createdAt: "desc" },
    });
    return factures.map(serializeFactureWithRelations);
  });

  app.post("/", { schema: { body: factureBodySchema } }, async (request, reply) => {
    const userId = request.user.userId;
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
      const facture = await app.prisma.facture.create({
        data: {
          number: body.number,
          status: body.status,
          amount: body.amount,
          date: body.date,
          due: body.due,
          clientId: body.clientId,
          devisId: body.devisId,
          userId,
        },
        include: includeRelations,
      });
      return created(reply, serializeFactureWithRelations(facture));
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const userId = request.user.userId;
    const facture = await app.prisma.facture.findFirst({
      where: { id: request.params.id, userId },
      include: includeRelations,
    });
    return facture ? serializeFactureWithRelations(facture) : notFound(reply, "Facture");
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: factureBodySchema } }, async (request, reply) => {
    const userId = request.user.userId;
    const body = request.body as FactureBody;

    if (body.amount <= 0) {
      return reply.code(400).send({ error: "Amount must be greater than 0" });
    }

    try {
      const existing = await app.prisma.facture.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Facture");

      const facture = await app.prisma.facture.update({
        where: { id: request.params.id },
        data: {
          number: body.number,
          status: body.status,
          amount: body.amount,
          date: body.date,
          due: body.due,
          clientId: body.clientId,
          devisId: body.devisId,
        },
        include: includeRelations,
      });
      return serializeFactureWithRelations(facture);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    const userId = request.user.userId;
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
