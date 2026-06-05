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
  icon?: string | null;
  tag?: string | null;
  description?: string | null;
  options?: Prisma.InputJsonValue;
  payment?: string | null;
  legal?: string | null;
  custom?: boolean;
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
    icon: { type: ["string", "null"] },
    tag: { type: ["string", "null"] },
    description: { type: ["string", "null"] },
    options: {},
    payment: { type: ["string", "null"] },
    legal: { type: ["string", "null"] },
    custom: { type: "boolean" },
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
  app.get("/", async (request) => {
    const userId = request.user.userId;
    const templates = await app.prisma.template.findMany({
      where: { userId },
      include: includeLines,
      orderBy: { createdAt: "desc" },
    });
    return templates.map(serializeTemplate);
  });

  app.post("/", { schema: { body: templateBodySchema } }, async (request, reply) => {
    const userId = request.user.userId;
    const body = request.body as TemplateBody;
    const template = await app.prisma.template.create({
      data: {
        name: body.name,
        icon: body.icon,
        tag: body.tag,
        description: body.description,
        options: body.options ?? [],
        payment: body.payment,
        legal: body.legal,
        custom: body.custom ?? false,
        userId,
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
    const userId = request.user.userId;
    const template = await app.prisma.template.findFirst({
      where: { id: request.params.id, userId },
      include: includeLines,
    });
    return template ? serializeTemplate(template) : notFound(reply, "Template");
  });

  app.put<{ Params: IdParams }>("/:id", { schema: { body: templateBodySchema } }, async (request, reply) => {
    const userId = request.user.userId;
    const body = request.body as TemplateBody;

    try {
      const existing = await app.prisma.template.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Template");

      const template = await app.prisma.$transaction(async (tx) => {
        if (body.lines) {
          await tx.templateLine.deleteMany({ where: { templateId: request.params.id } });
        }

        return tx.template.update({
          where: { id: request.params.id },
          data: {
            name: body.name,
            icon: body.icon,
            tag: body.tag,
            description: body.description,
            options: body.options ?? [],
            payment: body.payment,
            legal: body.legal,
            custom: body.custom ?? false,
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
    const userId = request.user.userId;
    try {
      const existing = await app.prisma.template.findFirst({
        where: { id: request.params.id, userId },
      });
      if (!existing) return notFound(reply, "Template");

      await app.prisma.template.delete({ where: { id: request.params.id } });
      return reply.code(204).send();
    } catch (error) {
      return prismaError(reply, error);
    }
  });
};
