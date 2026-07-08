import type { FastifyBaseLogger } from "fastify";
import { Prisma } from "@prisma/client";

type DocumentDelegate = {
  findFirst(args: {
    where: { userId: string; number: { startsWith: string } };
    orderBy: { number: "desc" };
    select: { number: true };
  }): Promise<{ number: string } | null>;
};

type CreateWithNumberOptions<T> = {
  delegate: DocumentDelegate;
  userId: string;
  prefix: "D" | "F" | "A";
  log?: FastifyBaseLogger;
  create: (number: string) => Promise<T>;
};

const MAX_NUMBER_RETRIES = 3;

export class DocumentNumberCollisionError extends Error {
  constructor(public readonly prefix: "D" | "F" | "A") {
    super(`Document number collision for ${prefix}`);
  }
}

export function uniqueConstraintFields(error: unknown): string[] {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return [];
  }

  const target = error.meta?.target;
  if (Array.isArray(target)) return target.map(String);
  if (typeof target === "string") return [target];
  return [];
}

export function isNumberUniqueConstraint(error: unknown) {
  return uniqueConstraintFields(error).includes("number");
}

async function nextDocumentNumber(delegate: DocumentDelegate, userId: string, prefix: "D" | "F" | "A") {
  const year = new Date().getFullYear();
  const fullPrefix = `${prefix}-${year}-`;
  const latest = await delegate.findFirst({
    where: { userId, number: { startsWith: fullPrefix } },
    orderBy: { number: "desc" },
    select: { number: true },
  });
  const lastNum = latest ? parseInt(latest.number.slice(fullPrefix.length), 10) || 0 : 0;
  return fullPrefix + String(lastNum + 1).padStart(4, "0");
}

export async function createWithDocumentNumber<T>({
  delegate,
  userId,
  prefix,
  log,
  create,
}: CreateWithNumberOptions<T>) {
  for (let attempt = 1; attempt <= MAX_NUMBER_RETRIES; attempt += 1) {
    const number = await nextDocumentNumber(delegate, userId, prefix);

    try {
      return await create(number);
    } catch (error) {
      if (isNumberUniqueConstraint(error) && attempt < MAX_NUMBER_RETRIES) {
        log?.warn(
          { code: "P2002", target: uniqueConstraintFields(error), number, attempt },
          "Document number collision, retrying with next number",
        );
        continue;
      }

      if (isNumberUniqueConstraint(error)) {
        log?.error(
          { code: "P2002", target: uniqueConstraintFields(error), number, attempt },
          "Document number collision after retries",
        );
        throw new DocumentNumberCollisionError(prefix);
      }

      throw error;
    }
  }

  throw new DocumentNumberCollisionError(prefix);
}
