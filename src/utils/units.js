// Unités de prestation. On manipule un CODE métier stable côté app/DB ; le
// libellé n'est qu'un affichage (miroir de backend/src/domain/units.ts).

export const UNIT_OPTIONS = [
  { code: "flat", label: "Forfait" },
  { code: "hour", label: "Heure" },
  { code: "minute", label: "Minute" },
  { code: "day", label: "Jour" },
  { code: "unit", label: "Unité" },
];

export const DEFAULT_UNIT_CODE = "flat";

const BY_CODE = new Map(UNIT_OPTIONS.map((u) => [u.code, u.label]));

export function isUnitCode(value) {
  return typeof value === "string" && BY_CODE.has(value);
}

// Normalise une valeur en code connu, sinon le forfait par défaut.
export function normalizeUnit(value) {
  return isUnitCode(value) ? value : DEFAULT_UNIT_CODE;
}

export function unitLabel(code) {
  return BY_CODE.get(code) || BY_CODE.get(DEFAULT_UNIT_CODE);
}
