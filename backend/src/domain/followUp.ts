import type { Prisma } from "@prisma/client";
import { businessDay, daysBetween, endOfBusinessDay, startOfBusinessDay } from "./calendar.js";
import { quoteExpiry, quoteValidityDay, type QuoteValidityInput } from "./validity.js";

// Suivi : ce qui appelle une action (factures en retard, devis qui expirent,
// devis acceptés à facturer). Une seule définition, partagée par le tableau
// de bord et les filtres de liste, pour que les chiffres ne se contredisent
// jamais d'un écran à l'autre.

// Début d'aujourd'hui, en heure suisse : une échéance au jour J n'est en
// retard qu'à J+1, comme dans les listes du frontend. Les échéances sont
// stockées à la fin de leur jour suisse (dueTerms.ts).
export function startOfToday(now: Date): Date {
  return startOfBusinessDay(businessDay(now));
}

// Facture en retard : émise ou envoyée, non réglée, échéance passée (ou
// marquée en retard). Les avoirs ne sont jamais « en retard ».
export function overdueInvoiceWhere(now: Date): Prisma.FactureWhereInput {
  return {
    kind: "INVOICE",
    status: { notIn: ["DRAFT", "PAID", "CANCELLED"] },
    OR: [{ status: "OVERDUE" }, { dueDate: { lt: startOfToday(now) } }],
  };
}

// Facture émise ou envoyée qui n'est pas (encore) en retard : c'est ainsi que
// les listes l'affichent (le retard prime sur « émise » / « envoyée »).
export function notOverdueInvoiceWhere(status: "ISSUED" | "SENT", now: Date): Prisma.FactureWhereInput {
  return {
    status,
    OR: [{ kind: "CREDIT_NOTE" }, { dueDate: null }, { dueDate: { gte: startOfToday(now) } }],
  };
}

// Filtre de liste par statut affiché. `null` = filtre simple sur l'enum.
export function invoiceDisplayStatusWhere(status: string, now: Date): Prisma.FactureWhereInput | null {
  if (status === "OVERDUE") return overdueInvoiceWhere(now);
  if (status === "ISSUED" || status === "SENT") return notOverdueInvoiceWhere(status, now);
  return null;
}

// Fin de validité d'un devis : définie une seule fois, dans validity.ts.
export { quoteExpiry, type QuoteValidityInput };

// Devis envoyés qui expirent dans `horizonDays` jours ou ont déjà expiré sans
// réponse, du plus urgent au moins urgent.
export function expiringQuotes<T extends QuoteValidityInput>(quotes: T[], now: Date, horizonDays = 7): Array<T & { expiresAt: Date; daysLeft: number }> {
  const today = businessDay(now);
  return quotes
    .map((quote) => {
      const lastDay = quoteValidityDay(quote, now);
      return lastDay ? { ...quote, expiresAt: endOfBusinessDay(lastDay), daysLeft: daysBetween(today, lastDay) } : null;
    })
    .filter((quote): quote is T & { expiresAt: Date; daysLeft: number } => quote !== null && quote.daysLeft <= horizonDays)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

// Jours de retard, comptés en jours suisses : une échéance au jour J compte
// un jour de retard à J+1.
export function daysLate(dueDate: Date | null, now: Date): number {
  if (!dueDate) return 0;
  return Math.max(0, daysBetween(businessDay(dueDate), businessDay(now)));
}
