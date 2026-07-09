// Validité d'un devis. Le MODE est la seule intention stockée (plus la date
// personnalisée en mode CUSTOM). La date affichée est DÉRIVÉE de la date
// d'émission + un délai ; on ne stocke donc jamais une date de validité
// redondante et potentiellement contradictoire, sauf choix explicite (CUSTOM).

export type ValidityMode = "RECEPTION" | "ONE_WEEK" | "ONE_MONTH" | "CUSTOM";

export const VALIDITY_MODES: ValidityMode[] = ["RECEPTION", "ONE_WEEK", "ONE_MONTH", "CUSTOM"];

// Défaut produit : un devis est valable 1 mois.
export const DEFAULT_VALIDITY_MODE: ValidityMode = "ONE_MONTH";

export function isValidityMode(value: unknown): value is ValidityMode {
  return typeof value === "string" && (VALIDITY_MODES as string[]).includes(value);
}

export function parseValidityMode(input: unknown): ValidityMode {
  return isValidityMode(input) ? input : DEFAULT_VALIDITY_MODE;
}

// Traduit le mode (+ date personnalisée) en instruction d'affichage pour le
// PDF : `validityDays` = nombre de jours à ajouter à la date d'émission
// (0 = « À réception »), `validityMonths` = mois calendaires à ajouter, ou
// `validityDate` = date explicite (mode CUSTOM). Le microservice PDF applique
// cette instruction (une seule source d'add-days/add-months).
export function resolveValidity(
  mode: ValidityMode,
  customDate?: string | Date | null,
): { validityDays: number | null; validityMonths: number | null; validityDate: string | null } {
  switch (mode) {
    case "RECEPTION":
      return { validityDays: 0, validityMonths: null, validityDate: null };
    case "ONE_WEEK":
      return { validityDays: 7, validityMonths: null, validityDate: null };
    case "CUSTOM": {
      const iso = customDate instanceof Date ? customDate.toISOString() : (customDate || null);
      return { validityDays: null, validityMonths: null, validityDate: iso };
    }
    case "ONE_MONTH":
    default:
      return { validityDays: null, validityMonths: 1, validityDate: null };
  }
}
