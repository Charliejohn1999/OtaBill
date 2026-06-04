import type { Prisma } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import { created, notFound, prismaError } from "../utils/http.js";
import { serializeTemplate } from "../utils/serialization.js";

type IdParams = { id: string };

type TemplateLineInput = {
  label: string;
  unit?: string | null;
  quantity: number;
  unitPrice: number;
};

type TemplateBody = {
  name: string;
  description?: string | null;
  options?: Prisma.InputJsonValue;
  lines?: TemplateLineInput[];
};

const templateLineInputSchema = {
  type: "object",
  required: ["label", "quantity", "unitPrice"],
  additionalProperties: false,
  properties: {
    label: { type: "string", minLength: 1 },
    unit: { type: ["string", "null"] },
    quantity: { type: "number" },
    unitPrice: { type: "number" },
  },
};

const templateBodySchema = {
  type: "object",
  required: ["name"],
  additionalProperties: false,
  properties: {
    name: { type: "string", minLength: 1 },
    description: { type: ["string", "null"] },
    options: {},
    lines: {
      type: "array",
      items: templateLineInputSchema,
    },
  },
};

const includeLines = {
  lines: {
    orderBy: { id: "asc" as const },
  },
};

export const templateRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", async () => {
    const templates = await app.prisma.template.findMany({
      include: includeLines,
      orderBy: { createdAt: "desc" },
    });
    return templates.map(serializeTemplate);
  });

  app.post("/", { schema: { body: templateBodySchema } }, async (request, reply) => {
    const body = request.body as TemplateBody;
    const template = await app.prisma.template.create({
      data: {
        name: body.name,
        description: body.description,
        options: body.options ?? [],
        lines: body.lines?.length
          ? {
              create: body.lines.map((line) => ({
                label: line.label,
                unit: line.unit,
                quantity: line.quantity,
                unitPrice: line.unitPrice,
              })),
            }
          : undefined,
      },
      include: includeLines,
    });
    return created(reply, serializeTemplate(template));
  });

  app.get<{ Params: IdParams }>("/:id", async (request, reply) => {
    const template = await app.prisma.template.findUnique({
      where: { id: request.params.id },
      include: includeLines,
    });
    return template ? serializeTemplate(template) : notFound(reply, "Template");
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: templateBodySchema } }, async (request, reply) => {
    const body = request.body as TemplateBody;

    try {
      const template = await app.prisma.$transaction(async (tx) => {
        if (body.lines) {
          await tx.templateLine.deleteMany({ where: { templateId: request.params.id } });
        }

        return tx.template.update({
          where: { id: request.params.id },
          data: {
            name: body.name,
            description: body.description,
            options: body.options ?? [],
            lines: body.lines
              ? {
                  create: body.lines.map((line) => ({
                    label: line.label,
                    unit: line.unit,
                    quantity: line.quantity,
                    unitPrice: line.unitPrice,
                  })),
                }
              : undefined,
          },
          include: includeLines,
        });
      });

      return serializeTemplate(template);
    } catch (error) {
      return prismaError(reply, error);
    }
  });

  app.delete<{ Params: IdParams }>("/:id", async (request, reply) => {
    try {
      await app.prisma.template.delete({ where: { id: request.params.id } });
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });
};
