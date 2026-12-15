import { addDays, addMonths, businessDay, endOfBusinessDay, parseDateOnly, type DateOnly } from "./calendar.js";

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

export type QuoteValidityInput = {
  // Date affichée du devis (jour choisi dans l'éditeur, remplacé par le jour
  // de l'envoi s'il est passé). Prioritaire : c'est celle que le PDF imprime.
  date?: string | null;
  issueDate?: Date | null;
  createdAt?: Date | null;
  validityMode: string;
  validityDate?: Date | string | null;
};

// Jour d'émission d'un devis, en heure suisse.
export function quoteIssueDay(quote: QuoteValidityInput, now: Date = new Date()): DateOnly {
  return parseDateOnly(quote.date) ?? businessDay(quote.issueDate ?? quote.createdAt ?? now);
}

// Dernier jour de validité d'un devis. UNE SEULE définition, pour la page
// publique, le PDF, les listes, le tableau de bord et l'assistant (audit de
// décembre 2026, MET-07) :
//  - personnalisé : le jour choisi ;
//  - 1 semaine / 1 mois : jour d'émission + délai ;
//  - à réception : le lendemain du jour d'émission.
// Le jour d'émission d'un devis envoyé est celui de son envoi : la validité
// court donc depuis l'envoi, jamais depuis la création du brouillon.
export function quoteValidityDay(quote: QuoteValidityInput, now: Date = new Date()): DateOnly | null {
  const mode = parseValidityMode(quote.validityMode);
  if (mode === "CUSTOM") return parseDateOnly(quote.validityDate ?? null);
  const issued = quoteIssueDay(quote, now);
  if (mode === "ONE_WEEK") return addDays(issued, 7);
  if (mode === "RECEPTION") return addDays(issued, 1);
  return addMonths(issued, 1);
}

// Dernier instant de validité : la fin de ce jour, en heure suisse.
export function quoteExpiry(quote: QuoteValidityInput, now: Date = new Date()): Date | null {
  const day = quoteValidityDay(quote, now);
  return day ? endOfBusinessDay(day) : null;
}

export function isQuoteExpired(quote: QuoteValidityInput, now: Date = new Date()): boolean {
  const expiry = quoteExpiry(quote, now);
  return expiry !== null && now.getTime() > expiry.getTime();
}
