import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";
import { serializeDevis, serializeFacture } from "../utils/serialization.js";

type IdParams = { id: string };

type FactureBody = {
  number: string;
  status: string;
  amount: number;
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
  app.get("/", async () => {
    const factures = await app.prisma.facture.findMany({
      include: includeRelations,
      orderBy: { createdAt: "desc" },
    });
    return factures.map(serializeFactureWithRelations);
  });

  app.post("/", { schema: { body: factureBodySchema } }, async (request, reply) => {
    try {
      const facture = await app.prisma.facture.create({
        data: request.body as FactureBody,
        include: includeRelations,
      });
      return created(reply, serializeFactureWithRelations(facture));
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const facture = await app.prisma.facture.findUnique({
      where: { id: request.params.id },
      include: includeRelations,
    });
    return facture ? serializeFactureWithRelations(facture) : notFound(reply, "Facture");
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: factureBodySchema } }, async (request, reply) => {
    try {
      const facture = await app.prisma.facture.update({
        where: { id: request.params.id },
        data: request.body as FactureBody,
        include: includeRelations,
      });
      return serializeFactureWithRelations(facture);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    try {
      await app.prisma.facture.delete({ where: { id: request.params.id } });
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });
};
