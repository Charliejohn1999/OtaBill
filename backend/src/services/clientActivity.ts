import type { PrismaClient } from "@prisma/client";
import { invoiceBalance, issuedCreditSelection } from "../domain/invoiceBalance.js";
import { startOfUtcDay } from "../domain/followUp.js";

export async function clientActivity(prisma: PrismaClient, userId: string, clientIds: string[]) {
  const [clients, quotes, invoices] = await Promise.all([
    prisma.client.findMany({ where: { userId, id: { in: clientIds } }, select: { id: true } }),
    prisma.devis.findMany({ where: { userId, clientId: { in: clientIds } },
      select: { clientId: true, status: true, currency: true, amountCts: true, issueDate: true, createdAt: true } }),
    prisma.facture.findMany({ where: { userId, clientId: { in: clientIds }, kind: "INVOICE" },
      select: { clientId: true, status: true, currency: true, amountCts: true, paidAt: true, paidAmountCts: true,
        dueDate: true, issueDate: true, createdAt: true, avoirs: issuedCreditSelection } }),
  ]);
  const add = (values: Record<string, number>, currency: string, cts: number) => { values[currency] = (values[currency] || 0) + cts / 100; };
  const today = startOfUtcDay(new Date());
  return Object.fromEntries(clients.map(({ id }) => {
    const docs = quotes.filter((d) => d.clientId === id);
    const bills = invoices.filter((d) => d.clientId === id);
    const paid: Record<string, number> = {}, outstanding: Record<string, number> = {}, overdue: Record<string, number> = {}, openQuotes: Record<string, number> = {};
    let overdueCount = 0, openQuoteCount = 0;
    for (const bill of bills) {
      const balance = invoiceBalance(bill);
      add(paid, bill.currency, balance.receivedCts);
      add(outstanding, bill.currency, balance.outstandingCts);
      if (balance.outstandingCts > 0 && (bill.status === "OVERDUE" || (bill.dueDate && bill.dueDate < today))) {
        overdueCount += 1; add(overdue, bill.currency, balance.outstandingCts);
      }
    }
    for (const doc of docs) if (["DRAFT", "SENT"].includes(doc.status)) {
      openQuoteCount += 1; add(openQuotes, doc.currency, doc.amountCts);
    }
    const dates = [...docs, ...bills].map((d) => (d.issueDate || d.createdAt).getTime());
    return [id, { devisCount: docs.length, factureCount: bills.length, paid, outstanding, overdue, openQuotes,
      overdueCount, openQuoteCount, lastActivity: dates.length ? new Date(dates.reduce((latest, date) => Math.max(latest, date), 0)).toISOString() : null,
      outstandingSort: Object.values(outstanding).reduce((a, b) => a + b, 0),
      overdueSort: Object.values(overdue).reduce((a, b) => a + b, 0) }];
  }));
}
