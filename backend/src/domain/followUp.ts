import type { Prisma } from "@prisma/client";
import type { ValidityMode } from "./validity.js";

// Suivi : ce qui appelle une action (factures en retard, devis qui expirent,
// devis acceptés à facturer). Une seule définition, partagée par le tableau
// de bord et les filtres de liste, pour que les chiffres ne se contredisent
// jamais d'un écran à l'autre.

const DAY_MS = 86_400_000;

// Début du jour (UTC) : une échéance au jour J n'est en retard qu'à J+1,
// comme dans les listes du frontend.
export function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// Facture en retard : émise ou envoyée, non réglée, échéance passée (ou
// marquée en retard). Les avoirs ne sont jamais « en retard ».
export function overdueInvoiceWhere(now: Date): Prisma.FactureWhereInput {
  return {
    kind: "INVOICE",
    status: { notIn: ["DRAFT", "PAID", "CANCELLED"] },
    OR: [{ status: "OVERDUE" }, { dueDate: { lt: startOfUtcDay(now) } }],
  };
}

// Facture émise ou envoyée qui n'est pas (encore) en retard : c'est ainsi que
// les listes l'affichent (le retard prime sur « émise » / « envoyée »).
export function notOverdueInvoiceWhere(status: "ISSUED" | "SENT", now: Date): Prisma.FactureWhereInput {
  return {
    status,
    OR: [{ kind: "CREDIT_NOTE" }, { dueDate: null }, { dueDate: { gte: startOfUtcDay(now) } }],
  };
}

// Filtre de liste par statut affiché. `null` = filtre simple sur l'enum.
export function invoiceDisplayStatusWhere(status: string, now: Date): Prisma.FactureWhereInput | null {
  if (status === "OVERDUE") return overdueInvoiceWhere(now);
  if (status === "ISSUED" || status === "SENT") return notOverdueInvoiceWhere(status, now);
  return null;
}

function addUtcMonths(date: Date, months: number): Date {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return target;
}

export type QuoteValidityInput = {
  issueDate: Date | null;
  createdAt: Date;
  validityMode: string;
  validityDate: Date | null;
};

// Fin de validité d'un devis, comme l'éditeur et le PDF : date d'émission +
// délai du mode, date explicite en mode personnalisé, aucune pour « à
// réception ».
export function quoteExpiry(quote: QuoteValidityInput): Date | null {
  const mode = (quote.validityMode || "ONE_MONTH") as ValidityMode;
  if (mode === "RECEPTION") return null;
  if (mode === "CUSTOM") return quote.validityDate ? startOfUtcDay(quote.validityDate) : null;
  const issued = startOfUtcDay(quote.issueDate ?? quote.createdAt);
  if (mode === "ONE_WEEK") return new Date(issued.getTime() + 7 * DAY_MS);
  return addUtcMonths(issued, 1);
}

// Devis envoyés qui expirent dans `horizonDays` jours ou ont déjà expiré sans
// réponse, du plus urgent au moins urgent.
export function expiringQuotes<T extends QuoteValidityInput>(quotes: T[], now: Date, horizonDays = 7): Array<T & { expiresAt: Date; daysLeft: number }> {
  const today = startOfUtcDay(now);
  return quotes
    .map((quote) => {
      const expiresAt = quoteExpiry(quote);
      return expiresAt ? { ...quote, expiresAt, daysLeft: Math.round((expiresAt.getTime() - today.getTime()) / DAY_MS) } : null;
    })
    .filter((quote): quote is T & { expiresAt: Date; daysLeft: number } => quote !== null && quote.daysLeft <= horizonDays)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

export function daysLate(dueDate: Date | null, now: Date): number {
  if (!dueDate) return 0;
  return Math.max(0, Math.round((startOfUtcDay(now).getTime() - startOfUtcDay(dueDate).getTime()) / DAY_MS));
}
