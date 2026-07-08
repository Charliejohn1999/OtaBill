// Statuts de documents : une seule source de vérité. La base stocke l'enum
// Prisma DocStatus ; l'API parle les libellés français canoniques (le
// frontend existant reste inchangé) ; les variantes historiques
// (« envoyée »/« envoye »/« paye »…) sont acceptées en entrée et normalisées.

export type DocStatusValue =
  | "DRAFT"
  | "SENT"
  | "ACCEPTED"
  | "REFUSED"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED";

export type DocKindValue = "devis" | "facture";

// Libellés canoniques exposés par l'API, par type de document.
const DEVIS_LABELS: Partial<Record<DocStatusValue, string>> = {
  DRAFT: "brouillon",
  SENT: "envoyé",
  ACCEPTED: "accepté",
  REFUSED: "refusé",
  CANCELLED: "annulé",
};

const FACTURE_LABELS: Partial<Record<DocStatusValue, string>> = {
  DRAFT: "brouillon",
  SENT: "envoyée",
  PAID: "payée",
  OVERDUE: "impayé",
  CANCELLED: "annulée",
};

// Toutes les écritures acceptées en entrée (payloads API + données legacy).
const INPUT_ALIASES: Record<string, DocStatusValue> = {
  brouillon: "DRAFT",
  draft: "DRAFT",
  "envoyé": "SENT",
  "envoyée": "SENT",
  envoye: "SENT",
  envoyee: "SENT",
  sent: "SENT",
  "accepté": "ACCEPTED",
  accepte: "ACCEPTED",
  accepted: "ACCEPTED",
  "refusé": "REFUSED",
  refuse: "REFUSED",
  refused: "REFUSED",
  "payé": "PAID",
  "payée": "PAID",
  paye: "PAID",
  payee: "PAID",
  paid: "PAID",
  "réglée": "PAID",
  reglee: "PAID",
  "impayé": "OVERDUE",
  impaye: "OVERDUE",
  overdue: "OVERDUE",
  retard: "OVERDUE",
  "en retard": "OVERDUE",
  "annulé": "CANCELLED",
  "annulée": "CANCELLED",
  annule: "CANCELLED",
  annulee: "CANCELLED",
  cancelled: "CANCELLED",
};

const DEVIS_STATUSES: DocStatusValue[] = ["DRAFT", "SENT", "ACCEPTED", "REFUSED", "CANCELLED"];
const FACTURE_STATUSES: DocStatusValue[] = ["DRAFT", "SENT", "PAID", "OVERDUE", "CANCELLED"];

export function statusLabel(kind: DocKindValue, status: DocStatusValue | string): string {
  const labels = kind === "devis" ? DEVIS_LABELS : FACTURE_LABELS;
  return labels[status as DocStatusValue] ?? String(status).toLowerCase();
}

// Normalise une entrée utilisateur/API vers l'enum. Retourne null si le
// libellé est inconnu ou n'existe pas pour ce type de document.
export function parseStatus(kind: DocKindValue, input: string): DocStatusValue | null {
  const value = INPUT_ALIASES[input.trim().toLowerCase()];
  if (!value) return null;
  const allowed = kind === "devis" ? DEVIS_STATUSES : FACTURE_STATUSES;
  return allowed.includes(value) ? value : null;
}

// Libellés acceptés dans les schémas JSON des routes (canoniques + variantes),
// filtrés par type de document.
export function acceptedStatusInputs(kind: DocKindValue): string[] {
  const allowed = new Set(kind === "devis" ? DEVIS_STATUSES : FACTURE_STATUSES);
  return Object.entries(INPUT_ALIASES)
    .filter(([, value]) => allowed.has(value))
    .map(([alias]) => alias);
}
