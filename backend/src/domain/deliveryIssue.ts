// E-mail non remis : le dernier e-mail parti pour un document a été rejeté par
// la messagerie du destinataire (événement BOUNCED du fournisseur). Tant que
// rien n'a été renvoyé, le document reste « envoyé » alors que le client n'a
// rien reçu : les listes et l'accueil doivent le dire.
//
// L'état n'est pas stocké : il se déduit du journal (dernier EmailMessage
// accepté par le fournisseur + événement BOUNCED de ce message). Un nouvel
// envoi réussi l'efface donc de lui-même.

export type DeliveryIssue = {
  kind: "bounced";
  toEmail: string;
  sentAt: string;
  bouncedAt: string;
};

type LastEmail = { id: string; toEmail: string; createdAt: Date };
type BounceEvent = { dedupeKey: string | null; occurredAt: Date };

export type DeliveryRelations = {
  status: string;
  emailMessages?: LastEmail[];
  events?: BounceEvent[];
};

// À ajouter au `include` (ou `select`) d'un devis ou d'une facture.
export const deliverySelection = {
  emailMessages: {
    where: { status: "sent" },
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
    take: 1,
    select: { id: true, toEmail: true, createdAt: true },
  },
  events: {
    where: { type: "BOUNCED" },
    select: { dedupeKey: true, occurredAt: true },
  },
};

// Filtre « au moins un rejet » : réduit la recherche aux rares documents
// concernés avant d'appliquer `deliveryIssueOf`.
export const hasBounceWhere = { events: { some: { type: "BOUNCED" } } };

// Un document clos (accepté, refusé, payé, annulé) ou repassé en brouillon
// n'attend plus rien de cet e-mail : le repère n'y a plus de sens.
const OPEN_STATUSES: Record<"devis" | "facture", readonly string[]> = {
  devis: ["SENT"],
  facture: ["ISSUED", "SENT", "OVERDUE"],
};

export function deliveryIssueOf(docType: "devis" | "facture", doc: DeliveryRelations): DeliveryIssue | null {
  if (!OPEN_STATUSES[docType].includes(doc.status)) return null;
  const last = doc.emailMessages?.[0];
  if (!last) return null;
  // Le webhook écrit `BOUNCED:<id de l'e-mail>` : un rejet ne compte que s'il
  // vise le dernier e-mail parti, pas un envoi plus ancien déjà corrigé.
  const bounce = doc.events?.find((event) => event.dedupeKey === `BOUNCED:${last.id}`);
  if (!bounce) return null;
  return {
    kind: "bounced",
    toEmail: last.toEmail,
    sentAt: last.createdAt.toISOString(),
    bouncedAt: bounce.occurredAt.toISOString(),
  };
}
