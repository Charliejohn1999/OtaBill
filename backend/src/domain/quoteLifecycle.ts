import { ConcurrentDocumentUpdateError } from "./statusCommands.js";

// Cycle de vie d'un devis après son envoi (audit de décembre 2026, MET-01 et
// MET-05). Règle unique : un lien public actif montre toujours le contenu du
// devis tel qu'il a été envoyé. Pour la tenir :
//  - seul un brouillon se modifie ;
//  - un devis envoyé se rouvre par une commande explicite, qui le repasse en
//    brouillon et désactive les liens déjà envoyés au client ;
//  - toute modification d'un brouillon désactive les liens qui existeraient
//    encore (envoi dont le résultat est resté inconnu, par exemple) ;
//  - un devis envoyé ou accepté ne se supprime pas.

export const QUOTE_SENT_LOCKED_MESSAGE =
  "Ce devis a été envoyé : son contenu est figé. Rouvre-le pour le modifier, le lien envoyé au client sera désactivé.";
export const QUOTE_FINAL_LOCKED_MESSAGE = "Ce devis est dans un état définitif et ne peut plus être modifié.";
export const QUOTE_DELETE_SENT_MESSAGE =
  "Un devis envoyé ne se supprime pas : le client a son lien. Annule-le, ou rouvre-le pour le modifier.";
export const QUOTE_DELETE_ACCEPTED_MESSAGE =
  "Un devis accepté ne se supprime pas : il porte la preuve d'acceptation du client.";

export class QuoteLifecycleError extends Error {
  constructor(message: string, public readonly code: string, public readonly statusCode = 409) {
    super(message);
    this.name = "QuoteLifecycleError";
  }
}

type QuoteState = { status: string; acceptance?: unknown | null };

// Motif de refus d'une modification de contenu, ou null si le devis est un
// brouillon modifiable.
export function quoteEditRefusal(quote: QuoteState): QuoteLifecycleError | null {
  if (quote.acceptance || ["ACCEPTED", "REFUSED", "CANCELLED"].includes(quote.status)) {
    return new QuoteLifecycleError(QUOTE_FINAL_LOCKED_MESSAGE, "QUOTE_FINAL");
  }
  if (quote.status !== "DRAFT") return new QuoteLifecycleError(QUOTE_SENT_LOCKED_MESSAGE, "QUOTE_SENT_LOCKED");
  return null;
}

// Motif de refus d'une suppression, ou null si le devis peut être supprimé.
export function quoteDeleteRefusal(quote: QuoteState): QuoteLifecycleError | null {
  if (quote.acceptance || quote.status === "ACCEPTED") {
    return new QuoteLifecycleError(QUOTE_DELETE_ACCEPTED_MESSAGE, "QUOTE_ACCEPTED");
  }
  if (quote.status === "SENT") return new QuoteLifecycleError(QUOTE_DELETE_SENT_MESSAGE, "QUOTE_SENT_LOCKED");
  return null;
}

// Désactive les liens publics d'un devis et retire son PDF partagé. À appeler
// dans la transaction qui modifie le devis. Renvoie le nombre de liens coupés.
export async function revokeQuoteLinks(tx: any, userId: string, devisId: string, now: Date = new Date()): Promise<number> {
  const revoked = await tx.publicDocumentAccess.updateMany({
    where: { userId, devisId, revokedAt: null },
    data: { revokedAt: now },
  });
  await tx.devisArtifact.deleteMany({ where: { devisId } });
  return revoked.count;
}

// Rouvre un devis envoyé pour le corriger : il redevient un brouillon, garde
// son numéro, et les liens déjà envoyés cessent de fonctionner. Le client
// reçoit un nouveau lien au prochain envoi. Sans effet sur un brouillon.
export async function reopenSentQuote(
  prisma: any,
  args: { userId: string; id: string; expectedVersion?: number },
) {
  return prisma.$transaction(async (tx: any) => {
    const existing = await tx.devis.findFirst({
      where: { id: args.id, userId: args.userId },
      include: { acceptance: { select: { devisId: true } } },
    });
    if (!existing) return null;
    if (existing.status === "DRAFT" && !existing.acceptance) return existing;
    if (existing.status !== "SENT" || existing.acceptance) {
      throw new QuoteLifecycleError("Seul un devis envoyé, pas encore accepté ni refusé, peut être rouvert.", "QUOTE_FINAL");
    }
    if (args.expectedVersion !== undefined && args.expectedVersion !== existing.version) {
      throw new ConcurrentDocumentUpdateError();
    }

    // Une acceptation en ligne concurrente change statut et version : la
    // réouverture échoue alors proprement, l'acceptation gagne.
    const changed = await tx.devis.updateMany({
      where: { id: existing.id, userId: args.userId, status: "SENT", version: existing.version },
      data: { status: "DRAFT", version: { increment: 1 }, publicTokenHash: null },
    });
    if (changed.count !== 1) throw new ConcurrentDocumentUpdateError();
    const revokedLinks = await revokeQuoteLinks(tx, args.userId, existing.id);

    await tx.documentEvent.create({
      data: {
        userId: args.userId,
        docType: "devis",
        devisId: existing.id,
        type: "STATUS_CHANGED",
        source: "user",
        dedupeKey: `STATUS_CHANGED:${existing.id}:${existing.version + 1}`,
        metadata: { from: "SENT", to: "DRAFT", reason: "reopened", revokedLinks },
      },
    });
    return tx.devis.findFirst({ where: { id: existing.id, userId: args.userId } });
  });
}
