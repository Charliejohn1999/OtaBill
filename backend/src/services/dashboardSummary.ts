import { invoiceBalance, issuedCreditSelection } from "../domain/invoiceBalance.js";
import { type PrismaClient } from "@prisma/client";
import { normalizeDocumentCurrency } from "../domain/currency.js";
import { accountCurrency } from "../countries/index.js";
import { fromCents } from "../domain/money.js";
import { statusLabel } from "../domain/status.js";
import { daysLate, expiringQuotes, overdueInvoiceWhere, startOfToday } from "../domain/followUp.js";
import { deliveryIssueOf, deliverySelection, hasBounceWhere } from "../domain/deliveryIssue.js";


function grouped(rows: Array<{ status: string; _count: { _all: number }; _sum: { amountCts: number | null } }>) {
  return rows.map((row) => ({ status: row.status, count: row._count._all, amountCts: row._sum.amountCts || 0 }));
}

// Résumé du compte (tableau de bord, suivi financier, Otarie IA) : agrégats sur
// tout le tenant, indépendants des pages chargées par l'interface.
export async function computeDashboardSummary(prisma: PrismaClient, userId: string, requestedCurrency?: string) {
  const profile = requestedCurrency ? null : await prisma.user.findUnique({ where: { id: userId }, select: { defaultCurrency: true, countryCode: true } });
  const currency = requestedCurrency ? normalizeDocumentCurrency(requestedCurrency) : accountCurrency(profile);
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const unpaidStatuses = ["ISSUED", "SENT", "OVERDUE"] as const;

  const [
    clientCount,
    devisGroups,
    invoiceRows,
    recentDevis,
    recentFactures,
    overdueRows,
    sentQuotes,
    toInvoiceRows,
    toInvoiceCount,
    bouncedDevis,
    bouncedFactures,
  ] = await Promise.all([
    prisma.client.count({ where: { userId } }),
    prisma.devis.groupBy({
      by: ["status"], where: { userId, currency }, _count: { _all: true }, _sum: { amountCts: true },
    }),
    prisma.facture.findMany({
      where: { userId, currency, kind: "INVOICE" },
      select: { id: true, clientId: true, amountCts: true, status: true, paidAt: true, paidAmountCts: true, dueDate: true, avoirs: issuedCreditSelection },
    }),
    prisma.devis.findMany({
      where: { userId, currency }, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 6,
      select: { id: true, number: true, status: true, amountCts: true, currency: true, date: true, updatedAt: true, client: { select: { name: true } } },
    }),
    prisma.facture.findMany({
      where: { userId, currency }, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 6,
      select: { id: true, number: true, status: true, amountCts: true, currency: true, date: true, paidAt: true, updatedAt: true, client: { select: { name: true } } },
    }),
    // « À faire » : factures en retard les plus anciennes d'abord…
    prisma.facture.findMany({
      where: { userId, currency, ...overdueInvoiceWhere(now) },
      orderBy: [{ dueDate: "asc" }, { id: "asc" }], take: 5,
      select: { id: true, number: true, amountCts: true, currency: true, dueDate: true, status: true, paidAmountCts: true, avoirs: issuedCreditSelection, client: { select: { name: true } } },
    }),
    // … devis envoyés (expiration calculée ici, comme l'éditeur)…
    prisma.devis.findMany({
      where: { userId, currency, status: "SENT" },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 500,
      select: { id: true, number: true, amountCts: true, currency: true, date: true, issueDate: true, createdAt: true, validityMode: true, validityDate: true, client: { select: { name: true } } },
    }),
    // … et devis acceptés qui n'ont pas encore de facture.
    prisma.devis.findMany({
      where: { userId, currency, status: "ACCEPTED", facture: null },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 5,
      select: { id: true, number: true, amountCts: true, currency: true, client: { select: { name: true } } },
    }),
    prisma.devis.count({ where: { userId, currency, status: "ACCEPTED", facture: null } }),
    // « Non remis » : documents encore ouverts dont un e-mail a été rejeté. Le
    // filtre ne garde que les rares documents concernés ; `deliveryIssueOf`
    // vérifie ensuite que le rejet vise bien le dernier e-mail parti.
    prisma.devis.findMany({
      where: { userId, currency, status: "SENT", ...hasBounceWhere },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 200,
      select: { id: true, number: true, status: true, amountCts: true, currency: true, client: { select: { name: true } }, ...deliverySelection },
    }),
    prisma.facture.findMany({
      where: { userId, currency, status: { in: ["ISSUED", "SENT", "OVERDUE"] }, ...hasBounceWhere },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 200,
      select: { id: true, number: true, status: true, amountCts: true, currency: true, client: { select: { name: true } }, ...deliverySelection },
    }),
  ]);
  const factureGroups: Array<{ status: string; count: number; amountCts: number }> = [];
  const paid = { count: 0, amountCts: 0, averageCts: 0 };
  const unpaid = { count: 0, amountCts: 0 };
  const overdue = { count: 0, amountCts: 0 };
  const monthly = new Map<string, number>();
  const revenue = new Map<string, number>();
  for (const row of invoiceRows) {
    const balance = invoiceBalance(row);
    let group = factureGroups.find((g) => g.status === row.status);
    if (!group) { group = { status: row.status, count: 0, amountCts: 0 }; factureGroups.push(group); }
    group.count += 1;
    group.amountCts += unpaidStatuses.includes(row.status as typeof unpaidStatuses[number]) ? balance.outstandingCts : row.status === "PAID" ? balance.receivedCts : row.amountCts;
    if (balance.receivedCts > 0) {
      paid.count += 1;
      paid.amountCts += balance.receivedCts;
      revenue.set(row.clientId, (revenue.get(row.clientId) || 0) + balance.receivedCts);
      if (row.paidAt && row.paidAt >= monthStart) {
        const month = row.paidAt.toISOString().slice(0, 7);
        monthly.set(month, (monthly.get(month) || 0) + balance.receivedCts);
      }
    }
    if (balance.outstandingCts > 0) {
      unpaid.count += 1; unpaid.amountCts += balance.outstandingCts;
      if (row.status === "OVERDUE" || (row.dueDate && row.dueDate < startOfToday(now))) {
        overdue.count += 1; overdue.amountCts += balance.outstandingCts;
      }
    }
  }
  paid.averageCts = paid.count ? Math.round(paid.amountCts / paid.count) : 0;
  const topRevenue = [...revenue].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([clientId, amountCts]) => ({ clientId, amountCts }));
  const expiring = expiringQuotes(sentQuotes, now);
  const undelivered = [
    ...bouncedDevis.map((doc) => ({ doc, docType: "devis" as const })),
    ...bouncedFactures.map((doc) => ({ doc, docType: "facture" as const })),
  ].flatMap(({ doc, docType }) => {
    const issue = deliveryIssueOf(docType, doc);
    return issue ? [{
      id: doc.id, docType, number: doc.number, client: doc.client.name, amountCts: doc.amountCts, currency: doc.currency,
      toEmail: issue.toEmail, bouncedAt: issue.bouncedAt,
    }] : [];
  }).sort((a, b) => b.bouncedAt.localeCompare(a.bouncedAt));

  const clientIds = topRevenue.map((row) => row.clientId);
  const topClients = clientIds.length
    ? await prisma.client.findMany({ where: { userId, id: { in: clientIds } }, select: { id: true, name: true } })
    : [];
  const clientNames = new Map(topClients.map((client) => [client.id, client.name]));
  const movements = [
    ...recentDevis.map((doc) => ({
      id: doc.id, kind: "Devis", number: doc.number, client: doc.client.name,
      amount: fromCents(doc.amountCts), currency: doc.currency, status: statusLabel("devis", doc.status),
      date: doc.date || doc.updatedAt.toISOString(), route: "devis-edit", updatedAt: doc.updatedAt,
    })),
    ...recentFactures.map((doc) => ({
      id: doc.id, kind: "Facture", number: doc.number, client: doc.client.name,
      amount: fromCents(doc.amountCts), currency: doc.currency, status: statusLabel("facture", doc.status),
      date: doc.date || doc.updatedAt.toISOString(), route: "facture-edit", updatedAt: doc.updatedAt,
    })),
  ].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()).slice(0, 8).map(({ updatedAt: _updatedAt, ...movement }) => movement);

  return {
    generatedAt: now.toISOString(),
    currency,
    clientCount,
    devis: grouped(devisGroups),
    factures: factureGroups,
    paid,
    unpaid,
    overdueCount: overdue.count,
    overdue,
    todo: {
      overdue: overdueRows.filter((doc) => invoiceBalance(doc).outstandingCts > 0).map((doc) => ({
        id: doc.id, number: doc.number, client: doc.client.name, amountCts: invoiceBalance(doc).outstandingCts, currency: doc.currency,
        dueDate: doc.dueDate?.toISOString() ?? null, daysLate: daysLate(doc.dueDate, now),
      })),
      overdueCount: overdue.count,
      expiring: expiring.slice(0, 5).map((doc) => ({
        id: doc.id, number: doc.number, client: doc.client.name, amountCts: doc.amountCts, currency: doc.currency,
        expiresAt: doc.expiresAt.toISOString(), daysLeft: doc.daysLeft,
      })),
      expiringCount: expiring.length,
      toInvoice: toInvoiceRows.map((doc) => ({
        id: doc.id, number: doc.number, client: doc.client.name, amountCts: doc.amountCts, currency: doc.currency,
      })),
      toInvoiceCount,
      undelivered: undelivered.slice(0, 5),
      undeliveredCount: undelivered.length,
    },
    monthlyRevenue: [...monthly].sort(([a], [b]) => a.localeCompare(b)).map(([month, amountCts]) => ({ month, amountCts })),
    movements,
    topClients: topRevenue.map((row) => ({
      id: row.clientId,
      name: clientNames.get(row.clientId) || "Client",
      revenueCts: row.amountCts,
    })),
  };
}

