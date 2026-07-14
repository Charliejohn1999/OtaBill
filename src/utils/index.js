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

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const today = () => {
  const d = new Date();
  const months = ["jan.", "fév.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  return `${d.getDate().toString().padStart(2, "0")} ${months[d.getMonth()]} ${d.getFullYear()}`;
};
