// Chiffres d'un client pour la page Clients et la fiche client.
//
// Les montants sont regroupés par devise : un client peut avoir des
// documents en CHF et en EUR, qu'on n'additionne jamais entre eux.
import { money } from "./index";
import { getInvoiceDisplayStatus, isInvoicePaid } from "./invoiceActions";
import { parseDocumentDate } from "./documentDeadline";

const OUTSTANDING = new Set(["émise", "envoyée", "en retard"]);
const OPEN_QUOTES = new Set(["brouillon", "envoyé"]);

function add(totals, currency, amount) {
  const code = currency || "";
  totals[code] = (totals[code] || 0) + (Number(amount) || 0);
}

const sum = (totals) => Object.values(totals).reduce((s, v) => s + v, 0);

export function clientStats(clientId, devis = [], factures = []) {
  const quotes = devis.filter((d) => d.clientId === clientId);
  // Un avoir n'est ni dû ni encaissé : il corrige une facture.
  const invoices = factures.filter((f) => f.clientId === clientId && f.kind !== "CREDIT_NOTE");
  const paid = {};
  const outstanding = {};
  const overdue = {};
  const openQuotes = {};
  let overdueCount = 0;
  let openQuoteCount = 0;

  for (const f of invoices) {
    const status = getInvoiceDisplayStatus(f);
    if (f.receivedAmount > 0 || isInvoicePaid(f)) add(paid, f.currency, f.receivedAmount ?? f.amount);
    else if (OUTSTANDING.has(status)) {
      add(outstanding, f.currency, f.outstandingAmount ?? f.amount);
      if (status === "en retard") { add(overdue, f.currency, f.outstandingAmount ?? f.amount); overdueCount += 1; }
    }
  }
  for (const d of quotes) {
    if (OPEN_QUOTES.has(String(d.status || "").toLowerCase())) { add(openQuotes, d.currency, d.amount); openQuoteCount += 1; }
  }

  let lastActivity = null;
  for (const doc of [...quotes, ...invoices]) {
    const date = parseDocumentDate(doc.date);
    if (date && (!lastActivity || date > lastActivity)) lastActivity = date;
  }

  return {
    devisCount: quotes.length,
    factureCount: invoices.length,
    paid,
    outstanding,
    overdue,
    overdueCount,
    openQuotes,
    openQuoteCount,
    lastActivity,
    // Valeurs de tri uniquement (devises confondues).
    outstandingSort: sum(outstanding),
    overdueSort: sum(overdue),
  };
}

// « 1 200 CHF », « 1 200 CHF + 300 € », ou « — » si rien.
export function formatAmounts(totals, fallbackCurrency) {
  const entries = Object.entries(totals).filter(([, v]) => v);
  if (entries.length === 0) return "—";
  return entries.map(([code, v]) => money(v, code || fallbackCurrency)).join(" + ");
}

export const hasAmount = (totals) => Object.values(totals).some(Boolean);

export const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

const byName = (a, b) => a.client.name.localeCompare(b.client.name, "fr", { sensitivity: "base" });
const byActivity = (a, b) => (b.stats.lastActivity?.getTime() || 0) - (a.stats.lastActivity?.getTime() || 0);

// Tri par défaut « priorité » : d'abord les retards, puis ce qui reste dû,
// puis l'activité la plus récente.
export const CLIENT_SORTS = {
  priority: (a, b) => (b.stats.overdueSort - a.stats.overdueSort)
    || (b.stats.outstandingSort - a.stats.outstandingSort)
    || byActivity(a, b) || byName(a, b),
  name: byName,
  activity: (a, b) => byActivity(a, b) || byName(a, b),
  outstanding: (a, b) => (b.stats.outstandingSort - a.stats.outstandingSort) || byName(a, b),
};

export function matchesClientSearch(client, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  return [client.name, client.companyName, client.contact, client.email, client.phone, client.city, client.postalCode]
    .some((v) => String(v || "").toLowerCase().includes(q));
}

