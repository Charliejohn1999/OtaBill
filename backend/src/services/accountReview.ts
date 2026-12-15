import type { PrismaClient } from "@prisma/client";
import { normalizeDocumentCurrency } from "../domain/currency.js";
import { businessDay, daysBetween } from "../domain/calendar.js";
import { daysLate, startOfToday } from "../domain/followUp.js";
import { isQuoteExpired } from "../domain/validity.js";
import { invoiceBalance, issuedCreditSelection } from "../domain/invoiceBalance.js";
import { fromCents } from "../domain/money.js";

// Bilan du compte : douze mois d'activité, encours par ancienneté, délais de
// paiement, conversion des devis, concentration du chiffre et points
// d'attention. Calcul pur à partir des documents du tenant, sans donnée de
// contact (ni email, ni téléphone, ni adresse, ni IBAN). Exposé par l'outil
// MCP get_account_review (docs/mcp.md).

const DAY_MS = 86_400_000;
const MAX_ROWS = 5000;
const STALE_DRAFT_DAYS = 14;

export type ReviewSignal = { level: "alert" | "watch" | "good"; code: string; message: string };

const monthKey = (date: Date) => date.toISOString().slice(0, 7);
const share = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0);
const median = (values: number[]) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

export async function computeAccountReview(prisma: PrismaClient, userId: string, now = new Date()) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      company: true, address: true, iban: true, qrIban: true, vatNumber: true, vatRegime: true, countryCode: true,
      defaultCurrency: true, remindersEnabled: true, paymentTerms: true, createdAt: true,
      documentSettings: { select: { logoImage: true } },
    },
  });
  const currency = normalizeDocumentCurrency(user?.defaultCurrency);
  const today = startOfToday(now);
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  const previousStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 23, 1));
  const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 6, now.getUTCDate()));
  const staleBefore = new Date(today.getTime() - STALE_DRAFT_DAYS * DAY_MS);

  const [invoices, quotes, clientCount, staleQuoteDrafts, staleInvoiceDrafts, otherQuotes, otherInvoices] = await Promise.all([
    prisma.facture.findMany({
      where: { userId, currency, kind: "INVOICE", status: { notIn: ["DRAFT", "CANCELLED"] } },
      orderBy: [{ issuedAt: "desc" }, { id: "desc" }], take: MAX_ROWS,
      select: {
        id: true, number: true, clientId: true, amountCts: true, status: true, issuedAt: true, issueDate: true, createdAt: true,
        paidAt: true, paidAmountCts: true, dueDate: true, avoirs: issuedCreditSelection, client: { select: { name: true } },
      },
    }),
    prisma.devis.findMany({
      where: { userId, currency, status: { not: "DRAFT" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: MAX_ROWS,
      select: {
        id: true, number: true, status: true, amountCts: true, date: true, issueDate: true, createdAt: true, validityMode: true, validityDate: true,
        facture: { select: { id: true } }, client: { select: { name: true } },
      },
    }),
    prisma.client.count({ where: { userId } }),
    prisma.devis.findMany({
      where: { userId, status: "DRAFT", updatedAt: { lt: staleBefore } }, orderBy: { updatedAt: "asc" }, take: 5,
      select: { id: true, number: true, amountCts: true, currency: true, updatedAt: true, client: { select: { name: true } } },
    }),
    prisma.facture.findMany({
      where: { userId, kind: "INVOICE", status: "DRAFT", updatedAt: { lt: staleBefore } }, orderBy: { updatedAt: "asc" }, take: 5,
      select: { id: true, number: true, amountCts: true, currency: true, updatedAt: true, client: { select: { name: true } } },
    }),
    prisma.devis.count({ where: { userId, currency: { not: currency } } }),
    prisma.facture.count({ where: { userId, currency: { not: currency } } }),
  ]);

  // Douze mois glissants, mois courant inclus.
  const months = Array.from({ length: 12 }, (_, index) => monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1))));
  const invoicedByMonth = new Map(months.map((month) => [month, 0]));
  const receivedByMonth = new Map(months.map((month) => [month, 0]));
  const byClient = new Map<string, { name: string; invoicedCts: number; lastInvoiceAt: Date; lifetimeCts: number }>();
  const aging = [
    { bucket: "Non échu", min: -Infinity, max: 0, count: 0, amountCts: 0 },
    { bucket: "1 à 30 jours de retard", min: 1, max: 30, count: 0, amountCts: 0 },
    { bucket: "31 à 60 jours de retard", min: 31, max: 60, count: 0, amountCts: 0 },
    { bucket: "61 à 90 jours de retard", min: 61, max: 90, count: 0, amountCts: 0 },
    { bucket: "Plus de 90 jours de retard", min: 91, max: Infinity, count: 0, amountCts: 0 },
  ];
  const oldestUnpaid: Array<{ id: string; number: string; client: string; amountCts: number; daysLate: number }> = [];
  const payDelays: number[] = [];
  let paidWithDue = 0;
  let paidLate = 0;
  let invoiced12 = 0;
  let invoicedPrevious = 0;
  let received12 = 0;
  let invoiceCount12 = 0;
  let outstandingCts = 0;
  let overdueCts = 0;

  for (const invoice of invoices) {
    const balance = invoiceBalance(invoice);
    const issued = invoice.issuedAt ?? invoice.issueDate ?? invoice.createdAt;
    const client = byClient.get(invoice.clientId) ?? { name: invoice.client.name, invoicedCts: 0, lastInvoiceAt: issued, lifetimeCts: 0 };
    client.lifetimeCts += balance.netCts;
    if (issued > client.lastInvoiceAt) client.lastInvoiceAt = issued;
    if (issued >= yearStart) {
      invoiced12 += balance.netCts;
      invoiceCount12 += 1;
      client.invoicedCts += balance.netCts;
      invoicedByMonth.set(monthKey(issued), (invoicedByMonth.get(monthKey(issued)) ?? 0) + balance.netCts);
    } else if (issued >= previousStart) {
      invoicedPrevious += balance.netCts;
    }
    byClient.set(invoice.clientId, client);

    if (invoice.paidAt && invoice.paidAt >= yearStart && balance.receivedCts > 0) {
      received12 += balance.receivedCts;
      receivedByMonth.set(monthKey(invoice.paidAt), (receivedByMonth.get(monthKey(invoice.paidAt)) ?? 0) + balance.receivedCts);
      payDelays.push(Math.max(0, Math.round((invoice.paidAt.getTime() - issued.getTime()) / DAY_MS)));
      if (invoice.dueDate) {
        paidWithDue += 1;
        if (businessDay(invoice.paidAt) > businessDay(invoice.dueDate)) paidLate += 1;
      }
    }

    if (balance.outstandingCts > 0) {
      const late = invoice.status === "OVERDUE" ? Math.max(1, daysLate(invoice.dueDate, now)) : daysLate(invoice.dueDate, now);
      const bucket = aging.find((row) => late >= row.min && late <= row.max) ?? aging[0];
      bucket.count += 1;
      bucket.amountCts += balance.outstandingCts;
      outstandingCts += balance.outstandingCts;
      if (late > 0) {
        overdueCts += balance.outstandingCts;
        oldestUnpaid.push({ id: invoice.id, number: invoice.number ?? "", client: invoice.client.name, amountCts: balance.outstandingCts, daysLate: late });
      }
    }
  }

  // Devis des douze derniers mois (hors brouillons).
  const quoteStats = { sent: 0, accepted: 0, refused: 0, pending: 0, cancelled: 0, expiredPending: 0, pendingCts: 0, acceptedCts: 0 };
  let toInvoiceCount = 0;
  let toInvoiceCts = 0;
  for (const quote of quotes) {
    if (quote.status === "ACCEPTED" && !quote.facture) { toInvoiceCount += 1; toInvoiceCts += quote.amountCts; }
    if ((quote.issueDate ?? quote.createdAt) < yearStart) continue;
    quoteStats.sent += 1;
    if (quote.status === "ACCEPTED") { quoteStats.accepted += 1; quoteStats.acceptedCts += quote.amountCts; }
    else if (quote.status === "REFUSED") quoteStats.refused += 1;
    else if (quote.status === "CANCELLED") quoteStats.cancelled += 1;
    else {
      quoteStats.pending += 1;
      quoteStats.pendingCts += quote.amountCts;
      if (isQuoteExpired(quote, now)) quoteStats.expiredPending += 1;
    }
  }
  const decided = quoteStats.accepted + quoteStats.refused;
  const acceptanceRate = decided ? share(quoteStats.accepted, decided) : null;

  const ranked = [...byClient.values()].filter((client) => client.invoicedCts > 0).sort((a, b) => b.invoicedCts - a.invoicedCts);
  const topShare = ranked.length ? share(ranked[0].invoicedCts, invoiced12) : 0;
  const dormant = [...byClient.values()]
    .filter((client) => client.lastInvoiceAt < sixMonthsAgo)
    .sort((a, b) => b.lifetimeCts - a.lifetimeCts);
  const growth = invoicedPrevious > 0 ? Math.round(((invoiced12 - invoicedPrevious) / invoicedPrevious) * 1000) / 10 : null;
  const averageDelay = payDelays.length ? Math.round(payDelays.reduce((sum, value) => sum + value, 0) / payDelays.length) : null;
  const lateShare = paidWithDue ? share(paidLate, paidWithDue) : null;
  const staleDrafts = [
    ...staleQuoteDrafts.map((doc) => ({ type: "quote" as const, ...doc })),
    ...staleInvoiceDrafts.map((doc) => ({ type: "invoice" as const, ...doc })),
  ].map((doc) => ({
    type: doc.type, id: doc.id, number: doc.number, client: doc.client.name, amount: fromCents(doc.amountCts), currency: doc.currency,
    idleDays: daysBetween(businessDay(doc.updatedAt), businessDay(now)),
  }));

  const profileGaps: string[] = [];
  if (!user?.company?.trim()) profileGaps.push("Nom de l'entreprise non renseigné");
  if (!user?.address?.trim()) profileGaps.push("Adresse de l'entreprise non renseignée");
  if (!user?.iban?.trim() && !user?.qrIban?.trim()) profileGaps.push("IBAN non renseigné : les factures n'indiquent pas où payer");
  if (user?.vatRegime !== "FRANCHISE" && !user?.vatNumber?.trim()) profileGaps.push("Numéro de TVA non renseigné alors que le compte facture la TVA");
  if (!user?.documentSettings?.logoImage) profileGaps.push("Pas de logo sur les documents");
  if (!user?.paymentTerms?.trim()) profileGaps.push("Conditions de paiement par défaut non renseignées");

  const money = (cts: number) => `${fromCents(cts).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
  const fr = (value: number) => String(value).replace(".", ",");
  const signals: ReviewSignal[] = [];
  const overdueCount = aging.slice(1).reduce((sum, row) => sum + row.count, 0);
  if (overdueCount) {
    signals.push({ level: aging[3].count + aging[4].count > 0 || share(overdueCts, outstandingCts) >= 50 ? "alert" : "watch", code: "overdue", message: `${overdueCount} facture(s) en retard pour ${money(overdueCts)}, soit ${fr(share(overdueCts, outstandingCts))} % de l'encours.` });
  } else if (outstandingCts > 0) {
    signals.push({ level: "good", code: "no_overdue", message: `Aucune facture en retard ; ${money(outstandingCts)} restent à encaisser dans les délais.` });
  }
  if (overdueCount && !user?.remindersEnabled) signals.push({ level: "watch", code: "reminders_off", message: "Les relances automatiques sont désactivées alors que des factures sont en retard." });
  if (toInvoiceCount) signals.push({ level: "alert", code: "to_invoice", message: `${toInvoiceCount} devis accepté(s) pas encore facturé(s), soit ${money(toInvoiceCts)} à facturer.` });
  if (ranked.length >= 2 && topShare >= 50) signals.push({ level: "watch", code: "concentration", message: `${ranked[0].name} représente ${fr(topShare)} % du chiffre facturé sur douze mois : forte dépendance à un seul client.` });
  if (acceptanceRate !== null && decided >= 4) {
    if (acceptanceRate < 35) signals.push({ level: "watch", code: "low_conversion", message: `Seuls ${fr(acceptanceRate)} % des devis tranchés sont acceptés (${quoteStats.accepted} sur ${decided}).` });
    else if (acceptanceRate >= 60) signals.push({ level: "good", code: "good_conversion", message: `${fr(acceptanceRate)} % des devis tranchés sont acceptés (${quoteStats.accepted} sur ${decided}).` });
  }
  if (quoteStats.expiredPending) signals.push({ level: "watch", code: "expired_quotes", message: `${quoteStats.expiredPending} devis envoyé(s) ont dépassé leur date de validité sans réponse.` });
  if (lateShare !== null && paidWithDue >= 4 && lateShare >= 40) signals.push({ level: "watch", code: "late_payers", message: `${fr(lateShare)} % des factures réglées l'ont été après l'échéance ; délai moyen de paiement ${averageDelay} jours.` });
  if (growth !== null) {
    if (growth <= -15) signals.push({ level: "watch", code: "revenue_down", message: `Chiffre facturé en baisse de ${fr(Math.abs(growth))} % par rapport aux douze mois précédents.` });
    else if (growth >= 15) signals.push({ level: "good", code: "revenue_up", message: `Chiffre facturé en hausse de ${fr(growth)} % par rapport aux douze mois précédents.` });
  }
  const lastThree = months.slice(-4, -1).map((month) => invoicedByMonth.get(month) ?? 0);
  if (invoiced12 > 0 && lastThree.every((value) => value === 0)) signals.push({ level: "watch", code: "quiet_quarter", message: "Aucune facture émise sur les trois derniers mois complets." });
  if (staleDrafts.length) signals.push({ level: "watch", code: "stale_drafts", message: `${staleDrafts.length} brouillon(s) sans modification depuis plus de ${STALE_DRAFT_DAYS} jours.` });
  if (dormant.length) signals.push({ level: "watch", code: "dormant_clients", message: `${dormant.length} client(s) déjà facturé(s) n'ont rien reçu depuis six mois.` });
  if (profileGaps.length) signals.push({ level: "watch", code: "profile", message: `Profil incomplet : ${profileGaps.length} point(s) à compléter dans les réglages.` });
  if (!invoices.length && !quotes.length) signals.push({ level: "watch", code: "empty", message: "Le compte n'a encore aucun devis envoyé ni facture émise." });

  return {
    generatedAt: now.toISOString(),
    currency,
    note: `Montants en ${currency} uniquement, totaux des documents nets des avoirs (TVA comprise si le compte la facture). Période : douze mois glissants, mois en cours inclus.${otherQuotes + otherInvoices ? ` ${otherQuotes + otherInvoices} document(s) dans une autre devise ne sont pas comptés.` : ""}`,
    activity: {
      invoicedLast12Months: fromCents(invoiced12),
      invoicedPrevious12Months: fromCents(invoicedPrevious),
      growthPercent: growth,
      receivedLast12Months: fromCents(received12),
      invoiceCount: invoiceCount12,
      averageInvoice: invoiceCount12 ? fromCents(Math.round(invoiced12 / invoiceCount12)) : 0,
      monthly: months.map((month) => ({ month, invoiced: fromCents(invoicedByMonth.get(month) ?? 0), received: fromCents(receivedByMonth.get(month) ?? 0) })),
    },
    receivables: {
      outstanding: fromCents(outstandingCts),
      overdue: fromCents(overdueCts),
      overdueSharePercent: share(overdueCts, outstandingCts),
      aging: aging.map((row) => ({ bucket: row.bucket, count: row.count, amount: fromCents(row.amountCts) })),
      oldestOverdue: oldestUnpaid.sort((a, b) => b.daysLate - a.daysLate).slice(0, 5)
        .map((row) => ({ id: row.id, number: row.number, client: row.client, amount: fromCents(row.amountCts), daysLate: row.daysLate })),
    },
    payments: {
      paidInvoices: payDelays.length,
      averageDaysToPay: averageDelay,
      medianDaysToPay: median(payDelays),
      paidLatePercent: lateShare,
      automaticReminders: Boolean(user?.remindersEnabled),
    },
    quotes: {
      sent: quoteStats.sent,
      accepted: quoteStats.accepted,
      refused: quoteStats.refused,
      pending: quoteStats.pending,
      cancelled: quoteStats.cancelled,
      acceptanceRatePercent: acceptanceRate,
      pendingAmount: fromCents(quoteStats.pendingCts),
      expiredWithoutAnswer: quoteStats.expiredPending,
      averageAcceptedQuote: quoteStats.accepted ? fromCents(Math.round(quoteStats.acceptedCts / quoteStats.accepted)) : 0,
      acceptedNotInvoiced: { count: toInvoiceCount, amount: fromCents(toInvoiceCts) },
    },
    clients: {
      total: clientCount,
      invoicedLast12Months: ranked.length,
      top: ranked.slice(0, 5).map((client) => ({ name: client.name, invoiced: fromCents(client.invoicedCts), sharePercent: share(client.invoicedCts, invoiced12) })),
      topClientSharePercent: topShare,
      dormant: dormant.slice(0, 5).map((client) => ({ name: client.name, lifetimeInvoiced: fromCents(client.lifetimeCts), lastInvoiceOn: client.lastInvoiceAt.toISOString().slice(0, 10) })),
      dormantCount: dormant.length,
    },
    housekeeping: { staleDrafts, profileGaps },
    signals,
  };
}

export type AccountReview = Awaited<ReturnType<typeof computeAccountReview>>;
