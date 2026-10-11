import { invoiceBalance, issuedCreditSelection } from "./invoiceBalance.js";
import { createHash } from "node:crypto";
import { assertStatusTransition, type DocStatusValue } from "./status.js";
import { ConcurrentDocumentUpdateError } from "./statusCommands.js";

const COMMAND_KEY_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{15,127}$/;

export class FinancialCommandError extends Error {
  constructor(message: string, public readonly statusCode = 400) {
    super(message);
    this.name = "FinancialCommandError";
  }
}

export function parseFinancialCommandKey(value: unknown) {
  const key = typeof value === "string" ? value.trim() : "";
  if (!COMMAND_KEY_RE.test(key)) {
    throw new FinancialCommandError("La commande exige un header Idempotency-Key valide (16 à 128 caractères).", 400);
  }
  return key;
}

function paymentHash(factureId: string, paidAt: Date, paymentMethod: string) {
  return createHash("sha256")
    .update(JSON.stringify({ factureId, paidAt: paidAt.toISOString(), paymentMethod }))
    .digest("hex");
}

export async function recordFullPayment(
  prisma: any,
  args: { userId: string; factureId: string; idempotencyKey: string; paidAt: Date; paymentMethod: string; expectedVersion?: number },
) {
  const paymentMethod = args.paymentMethod.trim();
  if (!paymentMethod || paymentMethod.length > 100) {
    throw new FinancialCommandError("Le moyen de paiement est obligatoire (100 caractères maximum).", 400);
  }
  if (Number.isNaN(args.paidAt.getTime())) throw new FinancialCommandError("Date de paiement invalide.", 400);
  const payloadHash = paymentHash(args.factureId, args.paidAt, paymentMethod);

  const run = async () => prisma.$transaction(async (tx: any) => {
    const replay = await tx.facture.findFirst({
      where: { userId: args.userId, paymentIdempotencyKey: args.idempotencyKey },
    });
    if (replay) {
      if (replay.id !== args.factureId || replay.paymentPayloadHash !== payloadHash) {
        throw new FinancialCommandError("Cette clé d'idempotence correspond à un autre règlement.", 409);
      }
      return { facture: replay, replayed: true };
    }

    const facture = await tx.facture.findFirst({ where: { id: args.factureId, userId: args.userId }, include: { avoirs: issuedCreditSelection } });
    if (!facture) return null;
    if (facture.kind !== "INVOICE" || !facture.issuedAt) {
      throw new FinancialCommandError("Seule une facture émise peut être réglée.", 409);
    }
    if (facture.status === "PAID") {
      throw new FinancialCommandError("Cette facture est déjà entièrement réglée.", 409);
    }
    if (args.expectedVersion !== undefined && args.expectedVersion !== facture.version) {
      throw new ConcurrentDocumentUpdateError();
    }
    assertStatusTransition("facture", facture.status as DocStatusValue, "PAID");

    const paidAmountCts = invoiceBalance(facture).outstandingCts;
    if (paidAmountCts <= 0) throw new FinancialCommandError("Cette facture ne présente plus de solde à régler.", 409);

    const changed = await tx.facture.updateMany({
      where: { id: facture.id, userId: args.userId, status: facture.status, version: facture.version },
      data: {
        status: "PAID",
        paidAt: args.paidAt,
        paidAmountCts,
        paymentMethod,
        paymentIdempotencyKey: args.idempotencyKey,
        paymentPayloadHash: payloadHash,
        version: { increment: 1 },
      },
    });
    if (changed.count !== 1) throw new ConcurrentDocumentUpdateError();
    await tx.documentEvent.create({
      data: {
        userId: args.userId,
        docType: "facture",
        factureId: facture.id,
        type: "PAID",
        source: "user",
        dedupeKey: `PAID:${facture.id}`,
        occurredAt: args.paidAt,
        metadata: { paymentMethod, settlement: "full", amountCts: paidAmountCts },
      },
    });
    return {
      facture: await tx.facture.findFirst({ where: { id: facture.id, userId: args.userId } }),
      replayed: false,
    };
  }, { isolationLevel: "Serializable" });

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if ((error as { code?: string })?.code === "P2034" && attempt < 3) continue;
      if ((error as { code?: string })?.code === "P2002" || error instanceof ConcurrentDocumentUpdateError) {
        const replay = await prisma.facture.findFirst({
          where: { userId: args.userId, paymentIdempotencyKey: args.idempotencyKey },
        });
        if (replay && replay.id === args.factureId && replay.paymentPayloadHash === payloadHash) {
          return { facture: replay, replayed: true };
        }
      }
      throw error;
    }
  }
  throw new ConcurrentDocumentUpdateError();
}

