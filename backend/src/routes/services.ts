import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";

type IdParams = { id: string };

type ServiceBody = {
  name: string;
  description?: string | null;
  unitPrice: number;
  unit?: string | null;
  category?: string | null;
  favorite?: boolean;
};

const serviceBodySchema = {
  type: "object",
  required: ["name", "unitPrice"],
  additionalProperties: false,
  properties: {
    name: { type: "string", minLength: 1 },
    description: { type: ["string", "null"] },
    unitPrice: { type: "number", minimum: 0 },
    unit: { type: ["string", "null"] },
    category: { type: ["string", "null"] },
    favorite: { type: "boolean" },
  },
};

type ListQuery = {
  active?: string;
  favorite?: string;
  category?: string;
  search?: string;
};

function serializeService(service: any) {
  return { ...service, unitPrice: Number(service.unitPrice) };
}

export const serviceRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Querystring: ListQuery }>("/", async (request) => {
    const userId = request.user.userId;
    const { active, favorite, category, search } = request.query as ListQuery;

    const where: any = { userId };

    if (active !== undefined) {
      where.active = active === "true";
    }
    if (favorite === "true") {
      where.favorite = true;
    }
    if (category) {
      where.category = category;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { category: { contains: search, mode: "insensitive" } },
      ];
    }

    const services = await app.prisma.service.findMany({
      where,
      orderBy: [{ favorite: "desc" }, { updatedAt: "desc" }],
    });

    return services.map(serializeService);
  });

  app.get("/categories", async (request) => {
    const userId = request.user.userId;
    const services = await app.prisma.service.findMany({
      where: { userId, active: true, category: { not: null } },
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" },
    });
    return services.map((s) => s.category).filter(Boolean);
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const userId = request.user.userId;
    const service = await app.prisma.service.findFirst({
      where: { id: request.params.id, userId },
    });
    return service ? serializeService(service) : notFound(reply, "Service");
  });

  app.post("/", { schema: { body: serviceBodySchema } }, async (request, reply) => {
    const userId = request.user.userId;
    const body = request.body as ServiceBody;
    try {
      const service = await app.prisma.service.create({
        data: {
          name: body.name,
          description: body.description ?? null,
          unitPrice: body.unitPrice,
          unit: body.unit ?? null,
          category: body.category ?? null,
          favorite: body.favorite ?? false,
          userId,
        },
      });
      return created(reply, serializeService(service));
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: serviceBodySchema } }, async (request, reply) => {
    const userId = request.user.userId;
    const body = request.body as ServiceBody;
    try {
      const existing = await app.prisma.service.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Service");
      const service = await app.prisma.service.update({
        where: { id: request.params.id },
        data: {
          name: body.name,
          description: body.description ?? null,
          unitPrice: body.unitPrice,
          unit: body.unit ?? null,
          category: body.category ?? null,
          favorite: body.favorite ?? false,
        },
      });
      return serializeService(service);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.patch<{ Params: IdParams }>("/:id/favorite", async (request, reply) => {
    const userId = request.user.userId;
    try {
      const existing = await app.prisma.service.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Service");
      const service = await app.prisma.service.update({
        where: { id: request.params.id },
        data: { favorite: !existing.favorite },
      });
      return serializeService(service);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.patch<{ Params: IdParams }>("/:id/archive", async (request, reply) => {
    const userId = request.user.userId;
    try {
      const existing = await app.prisma.service.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Service");
      const service = await app.prisma.service.update({
        where: { id: request.params.id },
        data: { active: !existing.active },
      });
      return serializeService(service);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    const userId = request.user.userId;
    try {
      const count = await app.prisma.service.deleteMany({
        where: { id: request.params.id, userId },
      });
      if (count.count === 0) return notFound(reply, "Service");
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });
};
