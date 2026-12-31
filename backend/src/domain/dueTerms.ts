// Échéance d'une facture. Le MODE est l'intention stockée (« à réception »,
// « 30 jours », ou une date personnalisée). La date d'échéance est DÉRIVÉE d'une
// date d'ancrage (date de facture) + un délai, sauf en mode CUSTOM.
//
// Contrairement à la validité d'un devis (dérivée à l'affichage par le PDF à
// partir d'une date ISO), la facture est un document légal figé à l'émission :
// on matérialise donc `dueDate` en base (DateTime réelle) plutôt que de la
// recalculer à chaque rendu, et on ne dépend pas du format de la date affichée.

import { addDays, businessDay, endOfBusinessDay, parseDateOnly } from "./calendar.js";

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

export type ResolvedDue = {
  dueMode: DueMode;
  // Délai en jours ajouté à la date d'ancrage (0 = « à réception », null = CUSTOM).
  dueDays: number | null;
  // Date d'échéance matérialisée : la fin du jour d'échéance, en heure suisse.
  dueDate: Date | null;
  // Libellé imprimé à la place de la date (« À réception »).
  due: string | null;
};

// Résout le mode (+ ancrage / date personnalisée) en échéance concrète.
// `anchor` = date de la facture : le jour de création pour un brouillon, puis
// le jour d'émission, recalculé à l'émission (audit de décembre 2026, MET-02).
//
// L'échéance est un JOUR : elle est stockée à la fin de ce jour, en heure
// suisse, pour que la facture ne passe en retard que le lendemain (MET-15).
// « À réception » porte aussi une date, le jour de la facture : sans elle la
// facture n'était jamais en retard ni relancée (MET-06). Le PDF continue
// d'imprimer « À réception ».
export function resolveDue(
  mode: DueMode,
  anchor: Date,
  customDate?: string | Date | null,
): ResolvedDue {
  const anchorDay = businessDay(anchor);
  if (mode === "RECEPTION") {
    return { dueMode: "RECEPTION", dueDays: 0, dueDate: endOfBusinessDay(anchorDay), due: "À réception" };
  }
  if (mode === "CUSTOM") {
    const day = parseDateOnly(customDate ?? null);
    return { dueMode: "CUSTOM", dueDays: null, dueDate: day ? endOfBusinessDay(day) : null, due: null };
  }
  const days = NET_DAYS[mode] ?? 0;
  return { dueMode: mode, dueDays: days, dueDate: endOfBusinessDay(addDays(anchorDay, days)), due: null };
}
