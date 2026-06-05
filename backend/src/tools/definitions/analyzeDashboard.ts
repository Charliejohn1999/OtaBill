import type { Tool } from "../types.js";
import { moneyToNumber } from "../../utils/serialization.js";

export const analyzeDashboard: Tool = {
  definition: {
    name: "analyze_dashboard",
    description:
      "Analyse les métriques business de l'utilisateur : CA, impayés, retards, tendances. Retourne les données brutes et un espace pour l'analyse textuelle IA.",
    category: "analytics",
    permissions: ["read"],
    params: [
      { name: "period", type: "string", description: "Période d'analyse", required: false, enum: ["month", "quarter", "year", "all"], default: "all" },
    ],
    output: {
      type: "object",
      description: "Métriques calculées + espace d'analyse IA",
      properties: {
        metrics: { type: "object", description: "{totalRevenue, paidRevenue, unpaidRevenue, overdueCount, quotesPending, conversionRate}" },
        topClients: { type: "array", description: "Meilleurs clients par CA [{name, revenue}]" },
        recentActivity: { type: "object", description: "Activité récente {newQuotes, newInvoices, paidInvoices}" },
        analysis: { type: "string", description: "Analyse textuelle (généré par IA)" },
      },
    },
    examples: [
      {
        title: "Vue d'ensemble annuelle",
        input: { period: "year" },
        output: {
          metrics: {
            totalRevenue: 45000,
            paidRevenue: 32000,
            unpaidRevenue: 13000,
            overdueCount: 2,
            quotesPending: 3,
            conversionRate: 72,
          },
          topClients: [
            { name: "Studio Omega", revenue: 15000 },
            { name: "Acme Corp", revenue: 12000 },
          ],
          recentActivity: { newQuotes: 4, newInvoices: 6, paidInvoices: 5 },
          analysis: null,
        },
      },
    ],
  },

  handler: async (input, context) => {
    const { userId, prisma } = context;

    const [factures, devis, clients] = await Promise.all([
      prisma.facture.findMany({
        where: { userId },
        include: { client: { select: { name: true } } },
      }),
      prisma.devis.findMany({
        where: { userId },
        select: { status: true, amount: true, createdAt: true },
      }),
      prisma.client.findMany({
        where: { userId },
        include: {
          factures: { select: { amount: true, status: true } },
        },
      }),
    ]);

    const paid = factures.filter((f: any) => ["payé", "payée"].includes(f.status?.toLowerCase()));
    const unpaid = factures.filter((f: any) => !["payé", "payée", "brouillon"].includes(f.status?.toLowerCase()));
    const overdue = factures.filter((f: any) => {
      if (["payé", "payée", "brouillon"].includes(f.status?.toLowerCase())) return false;
      if (f.dueDate && new Date(f.dueDate) < new Date()) return true;
      return ["en retard", "retard"].includes(f.status?.toLowerCase());
    });

    const paidRevenue = paid.reduce((s: number, f: any) => s + Number(f.amount), 0);
    const unpaidRevenue = unpaid.reduce((s: number, f: any) => s + Number(f.amount), 0);

    const sentQuotes = devis.filter((d: any) => d.status === "envoyé");
    const acceptedQuotes = devis.filter((d: any) => d.status === "accepté");
    const totalQuotes = devis.length;
    const conversionRate = totalQuotes > 0
      ? Math.round(((acceptedQuotes.length + factures.length) / Math.max(totalQuotes, 1)) * 100)
      : 0;

    const topClients = clients
      .map((c: any) => ({
        name: c.name,
        revenue: c.factures
          .filter((f: any) => ["payé", "payée"].includes(f.status?.toLowerCase()))
          .reduce((s: number, f: any) => s + Number(f.amount), 0),
      }))
      .filter((c: any) => c.revenue > 0)
      .sort((a: any, b: any) => b.revenue - a.revenue)
      .slice(0, 5);

    return {
      success: true,
      requiresConfirmation: false,
      requiresAI: true,
      data: {
        metrics: {
          totalRevenue: paidRevenue + unpaidRevenue,
          paidRevenue,
          unpaidRevenue,
          overdueCount: overdue.length,
          quotesPending: sentQuotes.length,
          conversionRate,
          totalInvoices: factures.length,
          totalQuotes,
        },
        topClients,
        recentActivity: {
          newQuotes: devis.filter((d: any) => d.status === "brouillon").length,
          newInvoices: unpaid.length,
          paidInvoices: paid.length,
        },
        analysis: null,
      },
    };
  },
};
