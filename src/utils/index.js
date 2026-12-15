import { businessDay } from "./businessCalendar";
import { FALLBACK_CURRENCY } from "./currency";

// Montant d'une ligne au centime, calculé comme le serveur
// (backend/src/domain/money.ts) : en entiers, millièmes de quantité par
// centimes de prix, arrondi commercial. 1,5 × 33,35 fait 50,03 à l'écran,
// dans le PDF et en base, jamais 50,025 (audit de décembre 2026, PDF-03).
const roundSigned = (value) => {
  const rounded = Math.round(Math.abs(value));
  return rounded === 0 ? 0 : Math.sign(value) * rounded;
};
export const lineTotalCents = (qty, price) =>
  roundSigned((roundSigned((Number(qty) || 0) * 1000) * roundSigned((Number(price) || 0) * 100)) / 1000);
export const lineTotal = (l) => lineTotalCents(l?.qty, l?.price) / 100;
// Total d'un document : la somme des lignes déjà arrondies, comme le serveur.
export const linesTotal = (lines) => (lines || []).reduce((sum, l) => sum + lineTotalCents(l?.qty, l?.price), 0) / 100;

// Symbole affiché après le montant (convention fr). Une devise inconnue est
// affichée par son code ISO plutôt que masquée derrière un mauvais symbole.
const CURRENCY_SYMBOLS = { EUR: "€", CHF: "CHF", USD: "$", GBP: "£" };

// Formate un montant avec la devise du document. Tout appel avec un document
// doit transmettre `doc.currency` ; sans devise, le repli est celui de toute
// l'application (utils/currency.js), jamais une devise propre à cet écran.
export const money = (n, currency) => {
  const value = (typeof n === "number" && !isNaN(n) ? n : 0).toLocaleString("fr-FR");
  const code = String(currency || FALLBACK_CURRENCY).trim().toUpperCase();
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
