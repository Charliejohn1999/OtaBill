// Échéance d'une facture. Le MODE est l'intention stockée (« à réception »,
// « 30 jours », ou une date personnalisée). La date d'échéance est DÉRIVÉE d'une
// date d'ancrage (date de facture) + un délai, sauf en mode CUSTOM.
//
// Contrairement à la validité d'un devis (dérivée à l'affichage par le PDF à
// partir d'une date ISO), la facture est un document légal figé à l'émission :
// on matérialise donc `dueDate` en base (DateTime réelle) plutôt que de la
// recalculer à chaque rendu, et on ne dépend pas du format de la date affichée.

export type DueMode = "RECEPTION" | "NET_15" | "NET_30" | "NET_45" | "NET_60" | "CUSTOM";

export const DUE_MODES: DueMode[] = ["RECEPTION", "NET_15", "NET_30", "NET_45", "NET_60", "CUSTOM"];

// Défaut produit : paiement à réception.
export const DEFAULT_DUE_MODE: DueMode = "RECEPTION";

const NET_DAYS: Partial<Record<DueMode, number>> = {
  NET_15: 15,
  NET_30: 30,
  NET_45: 45,
  NET_60: 60,
};

export function isDueMode(value: unknown): value is DueMode {
  return typeof value === "string" && (DUE_MODES as string[]).includes(value);
}

export function parseDueMode(input: unknown): DueMode {
  return isDueMode(input) ? input : DEFAULT_DUE_MODE;
}

function addDays(anchor: Date, days: number): Date {
  const result = new Date(anchor.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function toValidDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export type ResolvedDue = {
  dueMode: DueMode;
  // Délai en jours ajouté à la date d'ancrage (0 = « à réception », null = CUSTOM).
  dueDays: number | null;
  // Date d'échéance matérialisée, ou null (mode « à réception » : pas de date).
  dueDate: Date | null;
  // Libellé de repli affiché quand il n'y a pas de date (ex. « À réception »).
  due: string | null;
};

// Résout le mode (+ ancrage / date personnalisée) en échéance concrète.
// `anchor` = date de la facture (createdAt pour un brouillon, issuedAt à
// l'émission) ; ignorée en mode CUSTOM.
export function resolveDue(
  mode: DueMode,
  anchor: Date,
  customDate?: string | Date | null,
): ResolvedDue {
  if (mode === "RECEPTION") {
    return { dueMode: "RECEPTION", dueDays: 0, dueDate: null, due: "À réception" };
  }
  if (mode === "CUSTOM") {
    return { dueMode: "CUSTOM", dueDays: null, dueDate: toValidDate(customDate), due: null };
  }
  const days = NET_DAYS[mode] ?? 0;
  return { dueMode: mode, dueDays: days, dueDate: addDays(anchor, days), due: null };
}
