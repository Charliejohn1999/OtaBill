import type { FastifyReply } from "fastify";
import { Prisma } from "@prisma/client";

export function notFound(reply: FastifyReply, resource = "Resource") {
  return reply.code(404).send({ error: `${resource} not found` });
}

export function created(reply: FastifyReply, body: unknown) {
  return reply.code(201).send(body);
}

export function prismaError(reply: FastifyReply, error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") {
      return notFound(reply);
    }

    if (error.code === "P2002") {
      return reply.code(409).send({ error: "Unique constraint violation" });
    }

    if (error.code === "P2003" || error.code === "P2014") {
      return reply.code(409).send({ error: "Impossible de modifier ce document car il est encore lié à une autre donnée." });
    }
  }

  throw error;
}
