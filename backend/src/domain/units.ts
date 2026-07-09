// Unité d'une prestation : on stocke un CODE métier stable, jamais le libellé
// traduit (celui-ci peut changer sans migration). Le PDF reçoit le libellé
// déjà résolu ; l'éditeur mappe code -> libellé pour le sélecteur.

export type UnitCode = "flat" | "unit" | "hour" | "day" | "minute";

// Ordre = ordre d'affichage dans le sélecteur.
const UNIT_LABELS: Record<UnitCode, string> = {
  flat: "Forfait",
  unit: "Unité",
  hour: "Heure",
  day: "Jour",
  minute: "Minute",
};

export const UNIT_CODES = Object.keys(UNIT_LABELS) as UnitCode[];

// Défaut historique : une ligne sans unité était rendue « Forfait ».
export const DEFAULT_UNIT_CODE: UnitCode = "flat";

export function isUnitCode(value: unknown): value is UnitCode {
  return typeof value === "string" && (UNIT_CODES as string[]).includes(value);
}

// Normalise une entrée API en code stable ; null si absent/inconnu (le rendu
// retombera sur le forfait, comportement rétrocompatible).
export function parseUnit(input: unknown): UnitCode | null {
  return isUnitCode(input) ? input : null;
}

// Libellé utilisateur pour le PDF. null / inconnu -> « Forfait ».
export function unitLabel(code: unknown): string {
  return isUnitCode(code) ? UNIT_LABELS[code] : UNIT_LABELS[DEFAULT_UNIT_CODE];
}
