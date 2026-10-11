import { money } from "./index";
import { downloadDocumentPdfRouted } from "./pdfRender";

export const PAYMENT_METHODS = ["Virement", "Carte", "Espèces", "Chèque", "Autre"];

const PAID_STATUSES = new Set(["payé", "payée", "paye", "paid", "réglée", "reglee"]);
const DRAFT_STATUSES = new Set(["brouillon", "draft"]);
const SENT_STATUSES = new Set(["envoyé", "envoyée", "envoye", "impayé", "impayee", "sent"]);

function normalizeStatus(status) {
  return String(status || "").trim().toLowerCase();
}

export function isInvoicePaid(invoice) {
  return PAID_STATUSES.has(normalizeStatus(invoice?.status));
}

export function isInvoiceDraft(invoice) {
  return DRAFT_STATUSES.has(normalizeStatus(invoice?.status));
}

export function todayInputValue() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function toInputDate(value) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function isInvoiceOverdue(invoice, now = new Date()) {
  const status = normalizeStatus(invoice?.status);
  if (invoice?.kind === "CREDIT_NOTE" || !["émise", "emise", "issued", "envoyée", "envoyé", "envoye", "sent", "impayé", "impayee", "overdue", "en retard"].includes(status)) return false;
  if (["impayé", "impayee", "overdue", "en retard"].includes(status)) return true;
  const dueDate = parseDate(invoice?.dueDate);
  return Boolean(dueDate && startOfDay(dueDate) < startOfDay(now));
}

export function getInvoiceDisplayStatus(invoice) {
  if (isInvoicePaid(invoice)) return "payée";
  if (isInvoiceOverdue(invoice)) return "en retard";
  if (isInvoiceDraft(invoice)) return "brouillon";
  if (SENT_STATUSES.has(normalizeStatus(invoice?.status))) return "envoyée";
  return invoice?.status || "brouillon";
}

export function getClient(clients, clientId) {
  return clients.find(client => client.id === clientId) || null;
}

export async function downloadInvoicePdf(invoice, _client) {
  // Rendu PDF serveur unique.
  await downloadDocumentPdfRouted("factures", invoice);
}

export function buildReminderMailto(invoice, client) {
  if (!client?.email) return null;

  const subject = `Relance facture ${invoice.number}`;
  const due = invoice.dueDate ? `\nDate d'échéance : ${toInputDate(invoice.dueDate)}` : (invoice.due ? `\nÉchéance : ${invoice.due}` : "");
  const body = [
    `Bonjour ${client.name || ""},`,
    "",
    `Je me permets de revenir vers vous concernant la facture ${invoice.number} dont le solde à régler est de ${money(Number(invoice.outstandingAmount ?? invoice.amount) || 0, invoice.currency)}.${due}`,
    "",
    "Pouvez-vous me confirmer que le paiement est bien en cours ?",
    "",
    "Merci beaucoup,",
  ].join("\n");

  return `mailto:${encodeURIComponent(client.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

