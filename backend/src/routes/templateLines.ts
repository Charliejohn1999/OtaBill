import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";
import { serializeTemplateLine } from "../utils/serialization.js";

type IdParams = { id: string };
type Query = { templateId?: string };

type TemplateLineBody = {
  label: string;
  unit?: string | null;
  quantity: number;
  unitPrice: number;
  templateId: string;
};

const templateLineBodySchema = {
  type: "object",
  required: ["label", "quantity", "unitPrice", "templateId"],
  additionalProperties: false,
  properties: {
    label: { type: "string", minLength: 1 },
    unit: { type: ["string", "null"] },
    quantity: { type: "number" },
    unitPrice: { type: "number" },
    templateId: { type: "string", minLength: 1 },
  },
};

export const templateLineRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Querystring: Query }>("/", async (request) => {
    const lines = await app.prisma.templateLine.findMany({
      where: request.query.templateId ? { templateId: request.query.templateId } : undefined,
      orderBy: { id: "asc" },
    });
    return lines.map(serializeTemplateLine);
  });

  app.post("/", { schema: { body: templateLineBodySchema } }, async (request, reply) => {
    try {
      const line = await app.prisma.templateLine.create({ data: request.body as TemplateLineBody });
      return created(reply, serializeTemplateLine(line));
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const line = await app.prisma.templateLine.findUnique({ where: { id: request.params.id } });
    return line ? serializeTemplateLine(line) : notFound(reply, "TemplateLine");
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: templateLineBodySchema } }, async (request, reply) => {
    try {
      const line = await app.prisma.templateLine.update({
        where: { id: request.params.id },
        data: request.body as TemplateLineBody,
      });
      return serializeTemplateLine(line);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    try {
      await app.prisma.templateLine.delete({ where: { id: request.params.id } });
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });
};
