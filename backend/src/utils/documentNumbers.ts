import type { FastifyBaseLogger } from "fastify";
import { Prisma } from "@prisma/client";
import { businessYear } from "../domain/calendar.js";

export type DocumentNumberPrefix = "D" | "F" | "A";

type TransactionClient = Prisma.TransactionClient & {
  $queryRaw<T = unknown>(query: Prisma.Sql): Promise<T>;
};

type NumberingPrisma = {
  $transaction<T>(fn: (tx: TransactionClient) => Promise<T>): Promise<T>;
};

type CreateWithNumberOptions<T> = {
  prisma: NumberingPrisma;
  userId: string;
  prefix: DocumentNumberPrefix;
  log?: FastifyBaseLogger;
  now?: Date;
  create: (tx: TransactionClient, number: string) => Promise<T>;
};

const MAX_NUMBER_RETRIES = 5;

export class DocumentNumberCollisionError extends Error {
  constructor(public readonly prefix: DocumentNumberPrefix) {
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

export function formatDocumentNumber(prefix: DocumentNumberPrefix, year: number, value: number) {
  return `${prefix}-${year}-${String(value).padStart(4, "0")}`;
}

async function existingMaximum(tx: TransactionClient, userId: string, prefix: DocumentNumberPrefix, year: number) {
  const table = prefix === "D" ? Prisma.raw('"Devis"') : Prisma.raw('"Facture"');
  const fullPrefix = `${prefix}-${year}-`;
  const pattern = `^${prefix}-${year}-[0-9]+$`;
  const start = fullPrefix.length + 1; // SUBSTRING est indexé à partir de 1.
  const rows = await tx.$queryRaw<Array<{ lastValue: number }>>(Prisma.sql`
    SELECT COALESCE(MAX(SUBSTRING("number" FROM CAST(${start} AS integer))::integer), 0)::integer AS "lastValue"
    FROM ${table}
    WHERE "userId" = ${userId} AND "number" ~ ${pattern}
  `);
  return Number(rows[0]?.lastValue ?? 0);
}

async function reserveNumber(tx: TransactionClient, userId: string, prefix: DocumentNumberPrefix, year: number) {
  const latest = await existingMaximum(tx, userId, prefix, year);
  const proposed = latest + 1;
  const rows = await tx.$queryRaw<Array<{ lastValue: number }>>(Prisma.sql`
    INSERT INTO "DocumentCounter" ("userId", "documentType", "year", "lastValue", "createdAt", "updatedAt")
    VALUES (${userId}, ${prefix}, ${year}, ${proposed}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT ("userId", "documentType", "year") DO UPDATE SET
      "lastValue" = GREATEST("DocumentCounter"."lastValue" + 1, EXCLUDED."lastValue"),
      "updatedAt" = CURRENT_TIMESTAMP
    RETURNING "lastValue"
  `);
  const value = Number(rows[0]?.lastValue);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error("Le compteur de documents n'a pas renvoyé de valeur valide.");
  }
  return value;
}

export async function reserveDocumentNumber(
  tx: TransactionClient,
  userId: string,
  prefix: DocumentNumberPrefix,
  now = new Date(),
) {
  // L'année d'un numéro est celle de la Suisse : un document créé le
  // 1er janvier à 00 h 30 porte l'année nouvelle, pas celle d'UTC (MET-15).
  const year = businessYear(now);
  const value = await reserveNumber(tx, userId, prefix, year);
  return formatDocumentNumber(prefix, year, value);
}

// Le compteur et la création partagent une transaction. Deux créations
// concurrentes du même tenant attendent la même ligne DocumentCounter et
// reçoivent nécessairement deux valeurs distinctes.
export async function createWithDocumentNumber<T>({
  prisma,
  userId,
  prefix,
  log,
  now = new Date(),
  create,
}: CreateWithNumberOptions<T>) {
  const year = businessYear(now);

  for (let attempt = 1; attempt <= MAX_NUMBER_RETRIES; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const number = await reserveDocumentNumber(tx, userId, prefix, now);
        return create(tx, number);
      });
    } catch (error) {
      if (isNumberUniqueConstraint(error) && attempt < MAX_NUMBER_RETRIES) {
        log?.warn(
          { code: "P2002", target: uniqueConstraintFields(error), prefix, year, attempt },
          "Document number collision after counter reservation, retrying",
        );
        continue;
      }

      if (isNumberUniqueConstraint(error)) {
        log?.error(
          { code: "P2002", target: uniqueConstraintFields(error), prefix, year, attempt },
          "Document number collision after transactional retries",
        );
        throw new DocumentNumberCollisionError(prefix);
      }

      throw error;
    }
  }

  throw new DocumentNumberCollisionError(prefix);
}
