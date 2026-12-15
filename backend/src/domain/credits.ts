import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { formatDocumentDate } from "./documentDate.js";
import { FinancialCommandError } from "./payments.js";
import { assertStatusTransition, type DocStatusValue } from "./status.js";
import { ConcurrentDocumentUpdateError } from "./statusCommands.js";

type CreditLine = {
  label: string;
  description?: string | null;
  quantityMilli: number;
  unitPriceCts: number;
  unit?: string | null;
  vatRateCode?: string | null;
  vatRatePpm?: number | null;
};

function hashCredit(originalId: string, amountCts: number, lines: CreditLine[], reason?: string | null) {
  return createHash("sha256").update(JSON.stringify({ originalId, amountCts, lines, reason: reason?.trim() || null })).digest("hex");
}

export async function reserveCreditNote(prisma: any, args: {
  userId: string;
  originalId: string;
  idempotencyKey: string;
  amountCts: number;
  lines: CreditLine[];
  reason?: string | null;
}) {
  if (args.amountCts >= 0) throw new FinancialCommandError("Le montant de l'avoir doit être strictement négatif.");
  const payloadHash = hashCredit(args.originalId, args.amountCts, args.lines, args.reason);

  const run = () => prisma.$transaction(async (tx: any) => {
    const replay = await tx.facture.findFirst({ where: { userId: args.userId, creditRequestKey: args.idempotencyKey } });
    if (replay) {
      if (replay.relatedFactureId !== args.originalId || replay.creditPayloadHash !== payloadHash) {
        throw new FinancialCommandError("Cette clé d'idempotence correspond à un autre avoir.", 409);
      }
      return { credit: replay, replayed: true };
    }

    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Facture" WHERE "id" = ${args.originalId} AND "userId" = ${args.userId} FOR UPDATE`);
    const original = await tx.facture.findFirst({ where: { id: args.originalId, userId: args.userId } });
    if (!original) return null;
    if (original.kind !== "INVOICE") throw new FinancialCommandError("Un avoir ne peut pas être corrigé par un avoir.");
    if (!original.issuedAt) throw new FinancialCommandError("Cette facture est encore en brouillon : modifiez-la directement.");
    if (original.status === "CANCELLED") throw new FinancialCommandError("Cette facture est déjà entièrement créditée.", 409);

    const aggregate = await tx.facture.aggregate({
      where: { userId: args.userId, kind: "CREDIT_NOTE", relatedFactureId: original.id },
      _sum: { amountCts: true },
    });
    const alreadyCreditedCts = Math.abs(Number(aggregate._sum.amountCts ?? 0));
    if (alreadyCreditedCts + Math.abs(args.amountCts) > original.amountCts) {
      throw new FinancialCommandError(
        `Avoir trop élevé : il reste ${(original.amountCts - alreadyCreditedCts) / 100} ${original.currency} à créditer.`,
        409,
      );
    }

    const credit = await tx.facture.create({
      data: {
        // Comme une facture, l'avoir reçoit son numéro (A-…) à l'émission,
        // qui suit immédiatement cette réservation (MET-03).
        number: null,
        kind: "CREDIT_NOTE",
        status: "DRAFT",
        amountCts: args.amountCts,
        currency: original.currency,
        date: formatDocumentDate(new Date()),
        payment: original.payment,
        legal: args.reason?.trim()
          ? `${original.legal ? `${original.legal}\n` : ""}Motif de l'avoir : ${args.reason.trim()}`
          : original.legal,
        subtitle: `Avoir sur la facture ${original.number}`,
        showSubtitle: true,
        clientId: original.clientId,
        relatedFactureId: original.id,
        userId: args.userId,
        pdfSettings: original.pdfSettings ?? undefined,
        creditRequestKey: args.idempotencyKey,
        creditPayloadHash: payloadHash,
        lines: { create: args.lines },
      },
    });
    await tx.documentEvent.create({
      data: {
        userId: args.userId,
        docType: "facture",
        factureId: credit.id,
        type: "CREATED",
        source: "user",
        dedupeKey: `CREDIT_CREATED:${credit.id}`,
        metadata: { relatedFactureId: original.id },
      },
    });
    return { credit, replayed: false };
  }, { isolationLevel: "Serializable" });

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if ((error as { code?: string })?.code === "P2034" && attempt < 3) continue;
      if ((error as { code?: string })?.code === "P2002") {
        const replay = await prisma.facture.findFirst({ where: { userId: args.userId, creditRequestKey: args.idempotencyKey } });
        if (replay && replay.relatedFactureId === args.originalId && replay.creditPayloadHash === payloadHash) {
          return { credit: replay, replayed: true };
        }
      }
      throw error;
    }
  }
  throw new ConcurrentDocumentUpdateError();
}

export async function finalizeCreditedInvoice(prisma: any, userId: string, originalId: string) {
  return prisma.$transaction(async (tx: any) => {
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Facture" WHERE "id" = ${originalId} AND "userId" = ${userId} FOR UPDATE`);
    const original = await tx.facture.findFirst({ where: { id: originalId, userId } });
    if (!original) return null;
    const aggregate = await tx.facture.aggregate({
      where: { userId, kind: "CREDIT_NOTE", relatedFactureId: originalId, issuedAt: { not: null } },
      _sum: { amountCts: true },
    });
    const issuedCredits = Math.abs(Number(aggregate._sum.amountCts ?? 0));
    if (issuedCredits < original.amountCts || original.status === "CANCELLED") return original;
    assertStatusTransition("facture", original.status as DocStatusValue, "CANCELLED");
    const changed = await tx.facture.updateMany({
      where: { id: original.id, userId, version: original.version, status: original.status },
      data: { status: "CANCELLED", version: { increment: 1 } },
    });
    if (changed.count !== 1) throw new ConcurrentDocumentUpdateError();
    await tx.documentEvent.create({
      data: {
        userId,
        docType: "facture",
        factureId: original.id,
        type: "STATUS_CHANGED",
        source: "system",
        dedupeKey: `FULLY_CREDITED:${original.id}`,
        metadata: { from: original.status, to: "CANCELLED", reason: "fully-credited" },
      },
    });
    return tx.facture.findFirst({ where: { id: original.id, userId } });
  }, { isolationLevel: "Serializable" });
}
