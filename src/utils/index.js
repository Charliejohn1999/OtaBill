import { businessDay } from "./businessCalendar";

export const lineTotal = (l) => (Number(l.qty) || 0) * (Number(l.price) || 0);

// Symbole affiché après le montant (convention fr). Une devise inconnue est
// affichée par son code ISO plutôt que masquée derrière un mauvais symbole.
const CURRENCY_SYMBOLS = { EUR: "€", CHF: "CHF", USD: "$", GBP: "£" };

// Formate un montant avec la devise du document. Le défaut EUR ne sert que
// pour les données historiques sans devise : tout appel avec un document doit
// transmettre `doc.currency`.
export const money = (n, currency) => {
  const value = (typeof n === "number" && !isNaN(n) ? n : 0).toLocaleString("fr-FR");
  const code = String(currency || "EUR").trim().toUpperCase();
  return `${value} ${CURRENCY_SYMBOLS[code] || code}`;
};

// Une facture en brouillon n'a pas encore de numéro : il est attribué à
// l'émission (voir docs/business-rules.md). Les écrans écrivent « Brouillon »
// à sa place.
export const DRAFT_NUMBER_LABEL = "Brouillon";
export const documentNumber = (doc) => (doc?.number ? String(doc.number) : DRAFT_NUMBER_LABEL);

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Date du jour en heure suisse, dans l'écriture des dates de facture
// (« 15 déc. 2026 », comme backend/src/domain/documentDate.ts).
export const today = () => {
  const [year, month, day] = businessDay().split("-");
  const months = ["jan.", "fév.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  return `${day} ${months[Number(month) - 1]} ${year}`;
};
