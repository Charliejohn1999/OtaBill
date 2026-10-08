import { Prisma } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import { fromCents } from "../domain/money.js";
import { statusLabel } from "../domain/status.js";
import { daysLate, expiringQuotes, overdueInvoiceWhere } from "../domain/followUp.js";

type MonthlyRow = { month: Date; amountCts: bigint };

function grouped(rows: Array<{ status: string; _count: { _all: number }; _sum: { amountCts: number | null } }>) {
  return rows.map((row) => ({ status: row.status, count: row._count._all, amountCts: row._sum.amountCts || 0 }));
}

export const dashboardRoutes: FastifyPluginAsync = async (app) => {
  app.get("/summary", async (request) => {
    const { userId } = request.user;
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
    const unpaidStatuses = ["ISSUED", "SENT", "OVERDUE"] as const;

    const [
      clientCount,
      devisGroups,
      factureGroups,
      paid,
      unpaid,
      overdue,
      monthlyRows,
      recentDevis,
      recentFactures,
      topRevenue,
      overdueRows,
      sentQuotes,
      toInvoiceRows,
      toInvoiceCount,
    ] = await Promise.all([
      app.prisma.client.count({ where: { userId } }),
      app.prisma.devis.groupBy({
        by: ["status"], where: { userId }, _count: { _all: true }, _sum: { amountCts: true },
      }),
      app.prisma.facture.groupBy({
        by: ["status"], where: { userId, kind: "INVOICE" }, _count: { _all: true }, _sum: { amountCts: true },
      }),
      app.prisma.facture.aggregate({
        where: { userId, kind: "INVOICE", status: "PAID" },
        _count: { _all: true }, _sum: { amountCts: true }, _avg: { amountCts: true },
      }),
      app.prisma.facture.aggregate({
        where: { userId, kind: "INVOICE", status: { in: [...unpaidStatuses] } },
        _count: { _all: true }, _sum: { amountCts: true },
      }),
      app.prisma.facture.aggregate({
        where: { userId, ...overdueInvoiceWhere(now) },
        _count: { _all: true }, _sum: { amountCts: true },
      }),
      app.prisma.$queryRaw<MonthlyRow[]>(Prisma.sql`
        SELECT date_trunc('month', "paidAt") AS month,
               COALESCE(SUM("amountCts"), 0)::bigint AS "amountCts"
        FROM "Facture"
        WHERE "userId" = ${userId}
          AND kind = 'INVOICE'::"DocKind"
          AND status = 'PAID'::"DocStatus"
          AND "paidAt" >= ${monthStart}
        GROUP BY 1
        ORDER BY 1 ASC
      `),
      app.prisma.devis.findMany({
        where: { userId }, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 6,
        select: { id: true, number: true, status: true, amountCts: true, currency: true, date: true, updatedAt: true, client: { select: { name: true } } },
      }),
      app.prisma.facture.findMany({
        where: { userId }, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 6,
        select: { id: true, number: true, status: true, amountCts: true, currency: true, date: true, paidAt: true, updatedAt: true, client: { select: { name: true } } },
      }),
      app.prisma.facture.groupBy({
        by: ["clientId"], where: { userId, kind: "INVOICE", status: "PAID" },
        _sum: { amountCts: true }, orderBy: { _sum: { amountCts: "desc" } }, take: 5,
      }),
      // « À faire » : factures en retard les plus anciennes d'abord…
      app.prisma.facture.findMany({
        where: { userId, ...overdueInvoiceWhere(now) },
        orderBy: [{ dueDate: "asc" }, { id: "asc" }], take: 5,
        select: { id: true, number: true, amountCts: true, currency: true, dueDate: true, client: { select: { name: true } } },
      }),
      // … devis envoyés (expiration calculée ici, comme l'éditeur)…
      app.prisma.devis.findMany({
        where: { userId, status: "SENT" },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 500,
        select: { id: true, number: true, amountCts: true, currency: true, issueDate: true, createdAt: true, validityMode: true, validityDate: true, client: { select: { name: true } } },
      }),
      // … et devis acceptés qui n'ont pas encore de facture.
      app.prisma.devis.findMany({
        where: { userId, status: "ACCEPTED", facture: null },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 5,
        select: { id: true, number: true, amountCts: true, currency: true, client: { select: { name: true } } },
      }),
      app.prisma.devis.count({ where: { userId, status: "ACCEPTED", facture: null } }),
    ]);
    const expiring = expiringQuotes(sentQuotes, now);

    const clientIds = topRevenue.map((row) => row.clientId);
    const topClients = clientIds.length
      ? await app.prisma.client.findMany({ where: { userId, id: { in: clientIds } }, select: { id: true, name: true } })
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
      clientCount,
      devis: grouped(devisGroups),
      factures: grouped(factureGroups),
      paid: { count: paid._count._all, amountCts: paid._sum.amountCts || 0, averageCts: Math.round(paid._avg.amountCts || 0) },
      unpaid: { count: unpaid._count._all, amountCts: unpaid._sum.amountCts || 0 },
      overdueCount: overdue._count._all,
      overdue: { count: overdue._count._all, amountCts: overdue._sum.amountCts || 0 },
      todo: {
        overdue: overdueRows.map((doc) => ({
          id: doc.id, number: doc.number, client: doc.client.name, amountCts: doc.amountCts, currency: doc.currency,
          dueDate: doc.dueDate?.toISOString() ?? null, daysLate: daysLate(doc.dueDate, now),
        })),
        overdueCount: overdue._count._all,
        expiring: expiring.slice(0, 5).map((doc) => ({
          id: doc.id, number: doc.number, client: doc.client.name, amountCts: doc.amountCts, currency: doc.currency,
          expiresAt: doc.expiresAt.toISOString(), daysLeft: doc.daysLeft,
        })),
        expiringCount: expiring.length,
        toInvoice: toInvoiceRows.map((doc) => ({
          id: doc.id, number: doc.number, client: doc.client.name, amountCts: doc.amountCts, currency: doc.currency,
        })),
        toInvoiceCount,
      },
      monthlyRevenue: monthlyRows.map((row) => ({ month: row.month.toISOString().slice(0, 7), amountCts: Number(row.amountCts) })),
      movements,
      topClients: topRevenue.map((row) => ({
        id: row.clientId,
        name: clientNames.get(row.clientId) || "Client",
        revenueCts: row._sum.amountCts || 0,
      })),
    };
  });
};
