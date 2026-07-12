import { assertStatusTransition, type DocKindValue, type DocStatusValue } from "./status.js";

export class ConcurrentDocumentUpdateError extends Error {
  constructor() {
    super("Le document a été modifié par une autre action. Rechargez puis réessayez.");
    this.name = "ConcurrentDocumentUpdateError";
  }
}

type TransitionArgs = {
  userId: string;
  kind: DocKindValue;
  id: string;
  to: DocStatusValue;
  expectedVersion?: number;
  source?: "user" | "system";
};

async function transitionWithTx(tx: any, args: TransitionArgs) {
  const model = args.kind === "devis" ? tx.devis : tx.facture;
  const existing = await model.findFirst({ where: { id: args.id, userId: args.userId } });
  if (!existing) return null;
  const from = existing.status as DocStatusValue;
  const policyKind = args.kind === "facture" && existing.kind === "CREDIT_NOTE" ? "avoir" : args.kind;
  assertStatusTransition(policyKind, from, args.to);
  if (from === args.to) return existing;
  if (args.expectedVersion !== undefined && args.expectedVersion !== existing.version) {
    throw new ConcurrentDocumentUpdateError();
  }

  const changed = await model.updateMany({
    where: { id: args.id, userId: args.userId, status: from, version: existing.version },
    data: { status: args.to, version: { increment: 1 } },
  });
  if (changed.count !== 1) throw new ConcurrentDocumentUpdateError();

  await tx.documentEvent.create({
    data: {
      userId: args.userId,
      docType: args.kind,
      devisId: args.kind === "devis" ? args.id : null,
      factureId: args.kind === "facture" ? args.id : null,
      type: "STATUS_CHANGED",
      source: args.source ?? "user",
      dedupeKey: `STATUS_CHANGED:${args.id}:${existing.version + 1}`,
      metadata: { from, to: args.to },
    },
  });
  return model.findFirst({ where: { id: args.id, userId: args.userId } });
}

export function transitionDocumentStatus(prisma: any, args: TransitionArgs) {
  return prisma.$transaction((tx: any) => transitionWithTx(tx, args));
}

export function transitionManyDocumentStatuses(
  prisma: any,
  args: Omit<TransitionArgs, "id" | "expectedVersion"> & { ids: string[] },
) {
  return prisma.$transaction(async (tx: any) => {
    const rows = [];
    for (const id of [...new Set(args.ids)]) {
      const row = await transitionWithTx(tx, { ...args, id });
      if (row) rows.push(row);
    }
    return rows;
  });
}
