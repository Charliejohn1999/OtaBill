import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";

type IdParams = { id: string };

type ClientBody = {
  name: string;
  type?: string | null;
  contact?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  postalCode?: string | null;
  city?: string | null;
  country?: string | null;
  siret?: string | null;
  vatNumber?: string | null;
  color?: string | null;
};

const clientBodySchema = {
  type: "object",
  required: ["name"],
  additionalProperties: false,
  properties: {
    name: { type: "string", minLength: 1 },
    type: { type: ["string", "null"] },
    contact: { type: ["string", "null"] },
    email: { type: ["string", "null"] },
    phone: { type: ["string", "null"] },
    address: { type: ["string", "null"] },
    postalCode: { type: ["string", "null"] },
    city: { type: ["string", "null"] },
    country: { type: ["string", "null"] },
    siret: { type: ["string", "null"] },
    vatNumber: { type: ["string", "null"] },
    color: { type: ["string", "null"] },
  },
};

export const clientRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async (request) => {
    const { userId } = request.user;
    return app.prisma.client.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  });

  app.post("/", { schema: { body: clientBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    const body = request.body as ClientBody;
    const client = await app.prisma.client.create({ data: { ...body, userId } });
    return created(reply, client);
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const { userId } = request.user;
    const client = await app.prisma.client.findFirst({
      where: { id: request.params.id, userId },
    });
    return client ?? notFound(reply, "Client");
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: clientBodySchema } }, async (request, reply) => {
    const { userId } = request.user;
    try {
      const existing = await app.prisma.client.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Client");

      const client = await app.prisma.client.update({
        where: { id: existing.id },
        data: request.body as ClientBody,
      });
      return client;
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    const { userId } = request.user;
    try {
      const existing = await app.prisma.client.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Client");

      await app.prisma.client.delete({ where: { id: existing.id } });
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });
};
