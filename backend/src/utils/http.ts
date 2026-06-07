import type { FastifyReply } from "fastify";
import type { FastifyBaseLogger } from "fastify";
import { Prisma } from "@prisma/client";
import { uniqueConstraintFields } from "./documentNumbers.js";

export function notFound(reply: FastifyReply, resource = "Resource") {
  return reply.code(404).send({ error: `${resource} not found` });
}

export function created(reply: FastifyReply, body: unknown) {
  return reply.code(201).send(body);
}

export function prismaError(reply: FastifyReply, error: unknown, options: { log?: FastifyBaseLogger; uniqueMessage?: string } = {}) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") {
      return notFound(reply);
    }

    if (error.code === "P2002") {
      const target = uniqueConstraintFields(error);
      if (options.log) {
        options.log.warn({ err: error, code: error.code, target }, "Prisma unique constraint violation");
      } else {
        console.warn("Prisma unique constraint violation", { code: error.code, target });
      }
      return reply.code(409).send({
        error: options.uniqueMessage || "Impossible d’enregistrer cette donnée car elle existe déjà.",
      });
    }

    if (error.code === "P2003" || error.code === "P2014") {
      return reply.code(409).send({ error: "Impossible de modifier ce document car il est encore lié à une autre donnée." });
    }
  }

  throw error;
}
