// Information « à faire » d'un document dans les listes : validité restante
// d'un devis, échéance ou retard d'une facture. Remplace des colonnes peu
// utiles (« 3 lignes », « Manuel ») par ce qui appelle une action.
//
// Le ton suit les statuts du design system : neutral, warning, danger,
// success, muted.

import { addDays, addMonths, businessDay, dayToDate } from "./businessCalendar";
import { quoteInvoice } from "./quoteInvoice";

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const PARSE_MONTHS = {
  jan: 0, janv: 0, fev: 1, fevr: 1, mar: 2, mars: 2, avr: 3, mai: 4, juin: 5,
  juil: 6, aou: 7, aout: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
};

const strip = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\./g, "");

// Accepte les formats rencontrés dans les données : ISO (2026-10-01 ou
// date-heure), « 01/10/2026 » et « 01 oct. 2026 ». Renvoie une date locale à
// minuit, ou null. Un instant (date-heure) est ramené à son jour en heure
// suisse, pas à celui du navigateur : une échéance du 15 reste le 15 pour un
// utilisateur à Tokyo ou à Montréal.
export function parseDocumentDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : dayToDate(businessDay(value));
  const text = String(value).trim();
  let m = text.match(/^(\d{4})-(\d{2})-(\d{2})(T.*)?$/);
  if (m && !m[4]) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (m) {
    const d = new Date(text);
    return Number.isNaN(d.getTime()) ? null : dayToDate(businessDay(d));
  }
  m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = text.match(/^(\d{1,2})\s+([^\s\d]+)\s+(\d{4})$/);
  if (m && PARSE_MONTHS[strip(m[2])] !== undefined) return new Date(Number(m[3]), PARSE_MONTHS[strip(m[2])], Number(m[1]));
  return null;
}

// Format unique des dates dans les listes : « 1 oct. 2026 ».
export function formatListDate(value) {
  const d = parseDocumentDate(value);
  if (!d) return value ? String(value) : "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function startOfToday(now) {
  return dayToDate(businessDay(now));
}

function daysBetween(from, to) {
  return Math.round((to - from) / 86_400_000);
}

const isoDay = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

// Dernier jour de validité d'un devis. Le serveur le calcule une seule fois
// (`validUntil`, backend/src/domain/validity.ts) ; le calcul local ne sert
// qu'aux devis pas encore enregistrés et suit la même règle : date du devis
// + délai, le lendemain pour « à réception ».
export function devisExpiry(devis) {
  const served = parseDocumentDate(devis?.validUntil);
  if (served) return served;
  const mode = devis?.validityMode || "ONE_MONTH";
  if (mode === "CUSTOM") return parseDocumentDate(devis.validityDate);
  const issued = parseDocumentDate(devis?.date);
  if (!issued) return null;
  const day = isoDay(issued);
  if (mode === "ONE_WEEK") return dayToDate(addDays(day, 7));
  if (mode === "RECEPTION") return dayToDate(addDays(day, 1));
  return dayToDate(addMonths(day, 1));
}

const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

function devisDeadline(devis, factures, today) {
  const status = String(devis.status || "").toLowerCase();
  if (status === "accepté") {
    const invoice = quoteInvoice(devis, factures);
    return invoice
      ? { label: invoice.number ? `Facturé ${invoice.number}` : "Facture en brouillon", tone: invoice.number ? "success" : "warning" }
      : { label: "À facturer", tone: "warning" };
  }
  if (status === "refusé" || status === "annulé") return { label: "—", tone: "muted" };
  // La validité court depuis l'envoi : un brouillon n'expire pas.
  if (status === "brouillon") return { label: "Non envoyé", tone: "muted" };
  const expiry = devisExpiry(devis);
  if (!expiry) return { label: "—", tone: "muted" };
  const days = daysBetween(today, expiry);
  if (days < 0) return { label: `Expiré depuis ${plural(-days, "jour")}`, tone: "danger" };
  if (days === 0) return { label: "Expire aujourd'hui", tone: "warning" };
  return { label: `Expire dans ${plural(days, "jour")}`, tone: days <= 7 ? "warning" : "neutral" };
}

function factureDeadline(facture, today) {
  if (facture.kind === "CREDIT_NOTE") return { label: "Avoir", tone: "muted" };
  const status = String(facture.status || "").toLowerCase();
  if (status === "payée" || status === "payé") {
    const paid = parseDocumentDate(facture.paidAt);
    return { label: paid ? `Payée le ${formatListDate(facture.paidAt)}` : "Payée", tone: "success" };
  }
  if (status === "brouillon") return { label: "Non émise", tone: "muted" };
  if (status === "annulée" || status === "annulé") return { label: "—", tone: "muted" };
  const due = parseDocumentDate(facture.dueDate);
  if (!due) return { label: "À réception", tone: "neutral" };
  const days = daysBetween(today, due);
  // « À réception » : due le jour de la facture, en retard dès le lendemain.
  if (facture.dueMode === "RECEPTION" && days >= 0) return { label: "À réception", tone: "neutral" };
  if (days < 0) return { label: `En retard de ${plural(-days, "jour")}`, tone: "danger" };
  if (days === 0) return { label: "Échue aujourd'hui", tone: "warning" };
  return { label: `Échéance dans ${plural(days, "jour")}`, tone: days <= 3 ? "warning" : "neutral" };
}

export function documentDeadline(kind, doc, { factures = [], now = new Date() } = {}) {
  const today = startOfToday(now);
  return kind === "devis" ? devisDeadline(doc, factures, today) : factureDeadline(doc, today);
}
