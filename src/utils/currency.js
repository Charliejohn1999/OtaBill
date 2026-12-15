// Devise du compte et devise de repli : une seule définition pour tous les
// écrans (audit de décembre 2026, FE-02). Avant, le repli était l'euro sur
// certains écrans et le franc sur d'autres, et un même montant pouvait
// s'afficher dans deux devises.

// Devises qu'un document peut porter (backend/src/domain/currency.ts).
export const CURRENCIES = [
  { code: "CHF", label: "Franc suisse" },
  { code: "EUR", label: "Euro" },
  { code: "USD", label: "Dollar américain" },
  { code: "GBP", label: "Livre sterling" },
];

const CODES = new Set(CURRENCIES.map((currency) => currency.code));

// Repli ultime, celui du serveur : il ne sert que si ni le document ni le
// compte ne donnent de devise (compte pas encore chargé).
export const FALLBACK_CURRENCY = "CHF";

export function normalizeCurrency(value, fallback = FALLBACK_CURRENCY) {
  const code = String(value || "").trim().toUpperCase();
  return CODES.has(code) ? code : fallback;
}

// Devise du compte : celle qu'il a choisie, sinon celle de son pays (le
// serveur envoie les deux), sinon le repli.
export function accountCurrency(user) {
  return normalizeCurrency(user?.defaultCurrency, normalizeCurrency(user?.countryCurrency));
}

export function currencyLabel(code) {
  return CURRENCIES.find((currency) => currency.code === code)?.label || code;
}
