import { invoiceBalance, issuedCreditSelection, type BalanceInvoice } from "../../domain/invoiceBalance.js";
import type Anthropic from "@anthropic-ai/sdk";
import type { PrismaClient, Prisma } from "@prisma/client";
import { z } from "zod";
import { fromCents, fromMilli } from "../../domain/money.js";
import { parseStatus, statusLabel } from "../../domain/status.js";
import { daysLate, invoiceDisplayStatusWhere, quoteExpiry, startOfToday } from "../../domain/followUp.js";
import { UNIT_CODES, unitLabel } from "../../domain/units.js";
import type { DocumentCurrency } from "../../domain/currency.js";
import { computeDashboardSummary } from "../dashboardSummary.js";

// Outils d'Otarie IA. Deux familles, et aucune n'écrit de document métier :
// - lecture seule, toujours filtrée par le tenant (userId) ;
// - propositions : le serveur valide et prépare une carte que l'utilisateur
//   confirme lui-même dans l'interface (ouvrir l'éditeur, la relance…).
// Les résultats sont minimisés : ni email, ni téléphone, ni adresse, ni IBAN
// ne sont envoyés au modèle (voir docs/ai-safety.md).

export type OtarieToolContext = {
  prisma: PrismaClient;
  userId: string;
  currency: DocumentCurrency;
  paymentTerms: string | null;
  // Dernier message de l'utilisateur, conservé comme « prompt » du brouillon.
  prompt: string;
  now: Date;
};

export type QuoteProposal = {
  kind: "quote";
  draftId: string;
  clientId: string | null;
  clientName: string | null;
  title: string;
  currency: DocumentCurrency;
  total: number;
  lines: Array<{ label: string; description: string; quantity: number; unitPrice: number; unit: string }>;
};
export type ReminderProposal = {
  kind: "reminder";
  invoiceId: string;
  number: string;
  clientName: string;
  amount: number;
  currency: string;
  daysLate: number;
};
export type InvoiceProposal = {
  kind: "invoice_from_quote";
  quoteId: string;
  number: string;
  clientName: string;
  amount: number;
  currency: string;
};
export type OtarieProposal = QuoteProposal | ReminderProposal | InvoiceProposal;

export type ToolOutcome = { content: string; isError?: boolean; proposal?: OtarieProposal };

type ToolDefinition = {
  name: string;
  description: string;
  input_schema: Anthropic.Tool.InputSchema;
  input: z.ZodTypeAny;
  run: (input: any, ctx: OtarieToolContext) => Promise<ToolOutcome>;
};

const MAX_RESULT_CHARS = 20_000;
const QUOTE_STATUSES = ["brouillon", "envoyé", "accepté", "refusé", "annulé"] as const;
const INVOICE_STATUSES = ["brouillon", "émise", "envoyée", "payée", "en retard", "annulée"] as const;

const iso = (date: Date | null | undefined) => (date ? date.toISOString().slice(0, 10) : null);
const json = (value: unknown): ToolOutcome => {
  const text = JSON.stringify(value);
  return { content: text.length > MAX_RESULT_CHARS ? `${text.slice(0, MAX_RESULT_CHARS)}… (résultat tronqué, affine la recherche)` : text };
};
const fail = (message: string): ToolOutcome => ({ content: message, isError: true });

function documentTitle(doc: { subtitle: string | null; lines: Array<{ label: string }> }) {
  const subject = doc.subtitle?.trim();
  if (subject) return subject;
  const labels = doc.lines.map((line) => line.label.trim()).filter(Boolean);
  if (!labels.length) return "Sans prestation";
  return labels.length > 1 ? `${labels[0]} (+${labels.length - 1})` : labels[0];
}

function searchWhere(search: string | undefined) {
  const text = search?.trim();
  if (!text) return [];
  return [{ OR: [
    { number: { contains: text, mode: "insensitive" as const } },
    { subtitle: { contains: text, mode: "insensitive" as const } },
    { client: { name: { contains: text, mode: "insensitive" as const } } },
    { lines: { some: { label: { contains: text, mode: "insensitive" as const } } } },
  ] }];
}

const limitSchema = z.number().int().min(1).max(25).optional();

const searchClients: ToolDefinition = {
  name: "search_clients",
  description: "Cherche des clients du compte par nom (ou liste les plus récents sans requête). Renvoie l'identifiant, le nom, la ville et ce que le client a payé, doit encore et a en retard.",
  input_schema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Partie du nom du client" },
      limit: { type: "integer", minimum: 1, maximum: 25 },
    },
    additionalProperties: false,
  },
  input: z.object({ query: z.string().max(120).optional(), limit: limitSchema }).strict(),
  async run({ query, limit }, ctx) {
    const clients = await ctx.prisma.client.findMany({
      where: { userId: ctx.userId, ...(query?.trim() ? { name: { contains: query.trim(), mode: "insensitive" } } : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit ?? 10,
      select: { id: true, name: true, city: true, country: true },
    });
    const ids = clients.map((client) => client.id);
    const invoices = ids.length ? await ctx.prisma.facture.findMany({
      where: { userId: ctx.userId, clientId: { in: ids }, kind: "INVOICE", status: { not: "DRAFT" } },
      select: { clientId: true, status: true, amountCts: true, currency: true, dueDate: true, paidAt: true, paidAmountCts: true, avoirs: issuedCreditSelection },
    }) : [];
    const today = startOfToday(ctx.now);
    return json(clients.map((client) => {
      const own = invoices.filter((invoice) => invoice.clientId === client.id);
      const sum = (rows: typeof own, kind: "receivedCts" | "outstandingCts") => rows.reduce<Record<string, number>>((acc, row) => {
        acc[row.currency] = (acc[row.currency] ?? 0) + fromCents(invoiceBalance(row)[kind]);
        return acc;
      }, {});
      const unpaid = own.filter((row) => invoiceBalance(row).outstandingCts > 0);
      return {
        id: client.id,
        name: client.name,
        city: client.city,
        country: client.country,
        paid: sum(own, "receivedCts"),
        outstanding: sum(unpaid, "outstandingCts"),
        overdueInvoices: unpaid.filter((row) => row.status === "OVERDUE" || (row.dueDate && row.dueDate < today)).length,
      };
    }));
  },
};

const listQuotes: ToolDefinition = {
  name: "list_quotes",
  description: "Liste les devis du compte, du plus récent au plus ancien. Filtres : statut, client, texte (numéro, objet, prestation, nom du client). Indique la date d'expiration des devis envoyés et la facture liée.",
  input_schema: {
    type: "object",
    properties: {
      status: { type: "string", enum: [...QUOTE_STATUSES] },
      clientId: { type: "string" },
      search: { type: "string" },
      limit: { type: "integer", minimum: 1, maximum: 25 },
    },
    additionalProperties: false,
  },
  input: z.object({
    status: z.enum(QUOTE_STATUSES).optional(),
    clientId: z.string().max(100).optional(),
    search: z.string().max(120).optional(),
    limit: limitSchema,
  }).strict(),
  async run({ status, clientId, search, limit }, ctx) {
    const parsed = status ? parseStatus("devis", status) : null;
    const rows = await ctx.prisma.devis.findMany({
      where: {
        userId: ctx.userId,
        ...(parsed ? { status: parsed } : {}),
        ...(clientId ? { clientId } : {}),
        AND: searchWhere(search),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit ?? 10,
      select: {
        id: true, number: true, status: true, amountCts: true, currency: true, date: true, subtitle: true,
        issueDate: true, createdAt: true, validityMode: true, validityDate: true,
        client: { select: { name: true } },
        lines: { select: { label: true }, orderBy: { id: "asc" } },
        facture: { select: { number: true } },
      },
    });
    return json(rows.map((row) => ({
      id: row.id,
      number: row.number,
      title: documentTitle(row),
      client: row.client.name,
      amount: fromCents(row.amountCts),
      currency: row.currency,
      status: statusLabel("devis", row.status),
      date: row.date,
      expiresOn: row.status === "SENT" ? iso(quoteExpiry(row, ctx.now)) : null,
      invoicedBy: row.facture?.number ?? null,
    })));
  },
};

const listInvoices: ToolDefinition = {
  name: "list_invoices",
  description: "Liste les factures et avoirs du compte, du plus récent au plus ancien. Filtres : statut affiché (« en retard » = échéance passée et non payée), client, texte. Indique l'échéance, les jours de retard et la date de paiement.",
  input_schema: {
    type: "object",
    properties: {
      status: { type: "string", enum: [...INVOICE_STATUSES] },
      clientId: { type: "string" },
      search: { type: "string" },
      limit: { type: "integer", minimum: 1, maximum: 25 },
    },
    additionalProperties: false,
  },
  input: z.object({
    status: z.enum(INVOICE_STATUSES).optional(),
    clientId: z.string().max(100).optional(),
    search: z.string().max(120).optional(),
    limit: limitSchema,
  }).strict(),
  async run({ status, clientId, search, limit }, ctx) {
    const parsed = status ? parseStatus("facture", status) : null;
    const statusWhere: Prisma.FactureWhereInput = parsed
      ? (invoiceDisplayStatusWhere(parsed, ctx.now) ?? { status: parsed })
      : {};
    const rows = await ctx.prisma.facture.findMany({
      where: {
        userId: ctx.userId,
        ...(clientId ? { clientId } : {}),
        AND: [statusWhere, ...searchWhere(search)],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit ?? 10,
      select: {
        id: true, number: true, kind: true, status: true, amountCts: true, currency: true, date: true, subtitle: true,
        dueDate: true, paidAt: true, paidAmountCts: true, avoirs: issuedCreditSelection,
        client: { select: { name: true } },
        lines: { select: { label: true }, orderBy: { id: "asc" } },
      },
    });
    const today = startOfToday(ctx.now);
    return json(rows.map((row) => {
      const late = row.kind === "INVOICE" && !["DRAFT", "PAID", "CANCELLED"].includes(row.status)
        && (row.status === "OVERDUE" || (row.dueDate !== null && row.dueDate < today));
      return {
        id: row.id,
        number: row.number,
        kind: row.kind === "CREDIT_NOTE" ? "avoir" : "facture",
        outstanding: fromCents(invoiceBalance(row).outstandingCts),
        credited: fromCents(invoiceBalance(row).creditedCts),
        title: documentTitle(row),
        client: row.client.name,
        amount: fromCents(row.amountCts),
        currency: row.currency,
        status: late ? "en retard" : statusLabel("facture", row.status),
        date: row.date,
        dueOn: iso(row.dueDate),
        daysLate: late ? daysLate(row.dueDate, ctx.now) : 0,
        paidOn: iso(row.paidAt),
      };
    }));
  },
};

const getDocument: ToolDefinition = {
  name: "get_document",
  description: "Détail d'un devis ou d'une facture (lignes, quantités, prix, conditions), par identifiant ou par numéro (ex. D-2026-0042, F-2026-0007).",
  input_schema: {
    type: "object",
    properties: {
      type: { type: "string", enum: ["quote", "invoice"] },
      id: { type: "string" },
      number: { type: "string" },
    },
    required: ["type"],
    additionalProperties: false,
  },
  input: z.object({
    type: z.enum(["quote", "invoice"]),
    id: z.string().max(100).optional(),
    number: z.string().max(40).optional(),
  }).strict().refine((value) => value.id || value.number, "Donne un identifiant ou un numéro."),
  async run({ type, id, number }, ctx) {
    const where = { userId: ctx.userId, ...(id ? { id } : { number: { equals: String(number).trim(), mode: "insensitive" as const } }) };
    const lineSelect = { select: { label: true, description: true, quantityMilli: true, unitPriceCts: true, unit: true }, orderBy: { id: "asc" as const } };
    const doc = type === "quote"
      ? await ctx.prisma.devis.findFirst({ where, select: { id: true, number: true, status: true, amountCts: true, currency: true, date: true, subtitle: true, payment: true, client: { select: { id: true, name: true } }, lines: lineSelect } })
      : await ctx.prisma.facture.findFirst({ where, select: { id: true, number: true, status: true, amountCts: true, currency: true, date: true, subtitle: true, payment: true, dueDate: true, paidAt: true, paidAmountCts: true, avoirs: issuedCreditSelection, client: { select: { id: true, name: true } }, lines: lineSelect } });
    if (!doc) return fail(`${type === "quote" ? "Devis" : "Facture"} introuvable sur ce compte.`);
    return json({
      id: doc.id,
      number: doc.number,
      title: documentTitle(doc),
      client: doc.client,
      status: statusLabel(type === "quote" ? "devis" : "facture", doc.status),
      date: doc.date,
      total: fromCents(doc.amountCts),
      currency: doc.currency,
      paymentTerms: doc.payment,
      ...(type === "invoice" ? (() => {
        const invoice = doc as unknown as BalanceInvoice & { dueDate: Date | null; paidAt: Date | null };
        return { dueOn: iso(invoice.dueDate), paidOn: iso(invoice.paidAt), outstanding: fromCents(invoiceBalance(invoice).outstandingCts), credited: fromCents(invoiceBalance(invoice).creditedCts) };
      })() : {}),
      lines: doc.lines.map((line) => ({
        label: line.label,
        description: line.description,
        quantity: fromMilli(line.quantityMilli),
        unit: unitLabel(line.unit),
        unitPrice: fromCents(line.unitPriceCts),
        total: fromCents(Math.round(line.quantityMilli * line.unitPriceCts / 1000)),
      })),
    });
  },
};

const accountSummary: ToolDefinition = {
  name: "get_account_summary",
  description: "Vue d'ensemble du compte : encaissé, à encaisser, retards, devis par statut, chiffre d'affaires des 6 derniers mois, meilleurs clients et liste « à faire » (factures en retard, devis qui expirent, devis acceptés à facturer).",
  input_schema: { type: "object", properties: {}, additionalProperties: false },
  input: z.object({}).strict(),
  async run(_input, ctx) {
    const summary = await computeDashboardSummary(ctx.prisma, ctx.userId, ctx.currency);
    const amount = (cts: number) => fromCents(cts);
    return json({
      note: `Montants en ${summary.currency} uniquement, sans conversion ni addition des autres devises.`,
      clients: summary.clientCount,
      paid: { count: summary.paid.count, amount: amount(summary.paid.amountCts), averageInvoice: amount(summary.paid.averageCts) },
      outstanding: { count: summary.unpaid.count, amount: amount(summary.unpaid.amountCts) },
      overdue: { count: summary.overdue.count, amount: amount(summary.overdue.amountCts) },
      quotesByStatus: summary.devis.map((group) => ({ status: statusLabel("devis", group.status), count: group.count, amount: amount(group.amountCts) })),
      revenueLast6Months: summary.monthlyRevenue.map((row) => ({ month: row.month, amount: amount(row.amountCts) })),
      topClients: summary.topClients.map((client) => ({ name: client.name, paid: amount(client.revenueCts) })),
      todo: {
        overdueInvoices: summary.todo.overdue.map((row) => ({ id: row.id, number: row.number, client: row.client, amount: amount(row.amountCts), currency: row.currency, daysLate: row.daysLate })),
        overdueCount: summary.todo.overdueCount,
        expiringQuotes: summary.todo.expiring.map((row) => ({ id: row.id, number: row.number, client: row.client, amount: amount(row.amountCts), currency: row.currency, daysLeft: row.daysLeft })),
        expiringCount: summary.todo.expiringCount,
        quotesToInvoice: summary.todo.toInvoice.map((row) => ({ id: row.id, number: row.number, client: row.client, amount: amount(row.amountCts), currency: row.currency })),
        toInvoiceCount: summary.todo.toInvoiceCount,
      },
    });
  },
};

const priceHistory: ToolDefinition = {
  name: "search_price_history",
  description: "Cherche dans les prestations déjà facturées par l'utilisateur (libellé, unité, dernier prix, prix moyen, min, max, nombre d'utilisations). À utiliser avant de proposer un prix.",
  input_schema: {
    type: "object",
    properties: { query: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 25 } },
    required: ["query"],
    additionalProperties: false,
  },
  input: z.object({ query: z.string().min(1).max(120), limit: limitSchema }).strict(),
  async run({ query, limit }, ctx) {
    // Only immutable issued invoice lines are evidence of a billed price.
    // Autosaved drafts and catalogue suggestions never count as transactions.
    const rows = await ctx.prisma.factureLine.findMany({
      where: {
        facture: { userId: ctx.userId, kind: "INVOICE", issuedAt: { not: null }, currency: ctx.currency },
        OR: [
          { label: { contains: query.trim(), mode: "insensitive" } },
          { description: { contains: query.trim(), mode: "insensitive" } },
        ],
      },
      orderBy: [{ facture: { issuedAt: "desc" } }, { id: "desc" }],
      take: 2000,
      select: { label: true, unit: true, unitPriceCts: true, factureId: true, facture: { select: { issuedAt: true } } },
    });
    const groups = new Map<string, { label: string; unit: string; prices: number[]; invoiceIds: Set<string>; lastUsedOn: string | null }>();
    for (const row of rows) {
      const unit = row.unit || "flat";
      const key = JSON.stringify([row.label.trim().toLocaleLowerCase("fr"), unit]);
      let group = groups.get(key);
      if (!group) {
        group = { label: row.label, unit, prices: [], invoiceIds: new Set(), lastUsedOn: iso(row.facture.issuedAt) };
        groups.set(key, group);
      }
      group.prices.push(row.unitPriceCts);
      group.invoiceIds.add(row.factureId);
    }
    return json({ currency: ctx.currency, source: "issued_invoices", sampleLimit: 2000, possiblyTruncated: rows.length === 2000,
      items: [...groups.values()].slice(0, limit ?? 10).map((group) => ({
        label: group.label, unit: unitLabel(group.unit), currency: ctx.currency,
        lastPrice: fromCents(group.prices[0]),
        averagePrice: fromCents(Math.round(group.prices.reduce((sum, price) => sum + price, 0) / group.prices.length)),
        minPrice: fromCents(Math.min(...group.prices)), maxPrice: fromCents(Math.max(...group.prices)),
        timesUsed: group.invoiceIds.size, lastUsedOn: group.lastUsedOn,
      })),
    });
  },
};

const quoteLineInput = z.object({
  label: z.string().trim().min(1).max(140),
  description: z.string().trim().max(1500).optional().default(""),
  quantity: z.number().positive().max(1_000_000),
  unitPrice: z.number().min(0).max(10_000_000),
  unit: z.enum(UNIT_CODES as [string, ...string[]]).optional().default("flat"),
}).strict();

const proposeQuote: ToolDefinition = {
  name: "propose_quote",
  description: "Prépare un brouillon de devis que l'utilisateur ouvrira dans l'éditeur pour le vérifier et l'enregistrer. Ne crée aucun devis. Indique le client (identifiant obtenu via search_clients) quand il est connu. Prix hors taxes dans la devise du compte ; 8 lignes au maximum.",
  input_schema: {
    type: "object",
    properties: {
      clientId: { type: "string", description: "Identifiant du client, si connu" },
      title: { type: "string", description: "Objet du devis, court" },
      summary: { type: "string", description: "Une phrase qui résume la proposition" },
      lines: {
        type: "array",
        minItems: 1,
        maxItems: 8,
        items: {
          type: "object",
          properties: {
            label: { type: "string" },
            description: { type: "string", description: "Détail ; une ligne par point pour une liste à puces" },
            quantity: { type: "number", exclusiveMinimum: 0 },
            unitPrice: { type: "number", minimum: 0 },
            unit: { type: "string", enum: [...UNIT_CODES] },
          },
          required: ["label", "quantity", "unitPrice"],
          additionalProperties: false,
        },
      },
    },
    required: ["title", "lines"],
    additionalProperties: false,
  },
  input: z.object({
    clientId: z.string().max(100).optional(),
    title: z.string().trim().min(1).max(160),
    summary: z.string().trim().max(700).optional(),
    lines: z.array(quoteLineInput).min(1).max(8),
  }).strict(),
  async run({ clientId, title, summary, lines }, ctx) {
    const client = clientId
      ? await ctx.prisma.client.findFirst({ where: { id: clientId, userId: ctx.userId }, select: { id: true, name: true } })
      : null;
    if (clientId && !client) return fail("Ce client n'existe pas sur ce compte. Cherche-le avec search_clients ou propose le devis sans client.");
    const total = Math.round(lines.reduce((sum: number, line: z.infer<typeof quoteLineInput>) => sum + line.quantity * line.unitPrice, 0) * 100) / 100;
    // Même format que les brouillons de l'assistant historique : l'historique
    // et le marquage « utilisé » à l'enregistrement du devis restent valables.
    const draft = await ctx.prisma.aiDraft.create({
      data: {
        userId: ctx.userId,
        intent: "draft_devis",
        prompt: ctx.prompt.slice(0, 5000) || title,
        title,
        totalAmount: total,
        status: "draft",
        result: {
          intent: "draft_devis",
          currency: ctx.currency,
          quote: {
            title,
            summary: summary || title,
            lines: lines.map((line: z.infer<typeof quoteLineInput>) => ({
              label: line.label, description: line.description, quantity: line.quantity, unitPrice: line.unitPrice, priceSource: "explicit",
            })),
            total,
            paymentTerms: ctx.paymentTerms ?? "",
            legalMentions: "",
          },
          warnings: [],
        },
      },
    });
    const proposal: QuoteProposal = {
      kind: "quote",
      draftId: draft.id,
      clientId: client?.id ?? null,
      clientName: client?.name ?? null,
      title,
      currency: ctx.currency,
      total,
      lines: lines.map((line: z.infer<typeof quoteLineInput>) => ({ ...line, unit: line.unit })),
    };
    return {
      content: `Brouillon prêt (total ${total} ${ctx.currency} HT${client ? `, client ${client.name}` : ", sans client"}). L'utilisateur voit une carte « Ouvrir dans l'éditeur » : rien n'est créé tant qu'il n'enregistre pas.`,
      proposal,
    };
  },
};

const proposeReminder: ToolDefinition = {
  name: "propose_invoice_reminder",
  description: "Propose la relance d'une facture émise et non payée. L'utilisateur relit l'email de relance pré-rempli puis l'envoie lui-même.",
  input_schema: {
    type: "object",
    properties: { invoiceId: { type: "string" } },
    required: ["invoiceId"],
    additionalProperties: false,
  },
  input: z.object({ invoiceId: z.string().max(100) }).strict(),
  async run({ invoiceId }, ctx) {
    const invoice = await ctx.prisma.facture.findFirst({
      where: { id: invoiceId, userId: ctx.userId },
      select: { id: true, number: true, kind: true, status: true, amountCts: true, currency: true, dueDate: true, paidAmountCts: true, avoirs: issuedCreditSelection, client: { select: { name: true } } },
    });
    if (!invoice) return fail("Facture introuvable sur ce compte.");
    if (invoice.kind !== "INVOICE" || !["ISSUED", "SENT", "OVERDUE"].includes(invoice.status)) {
      return fail(`${invoice.number ? `La facture ${invoice.number}` : "Cette facture"} est ${statusLabel("facture", invoice.status)} : elle ne se relance pas.`);
    }
    if (invoiceBalance(invoice).outstandingCts <= 0) return fail("Cette facture ne présente plus de solde à relancer.");
    const proposal: ReminderProposal = {
      kind: "reminder",
      invoiceId: invoice.id,
      number: invoice.number ?? "",
      clientName: invoice.client.name,
      amount: fromCents(invoiceBalance(invoice).outstandingCts),
      currency: invoice.currency,
      daysLate: daysLate(invoice.dueDate, ctx.now),
    };
    return { content: `Relance prête pour ${invoice.number}. L'utilisateur voit une carte « Préparer la relance » et envoie lui-même l'email.`, proposal };
  },
};

const proposeInvoice: ToolDefinition = {
  name: "propose_invoice_from_quote",
  description: "Propose de facturer un devis accepté qui n'a pas encore de facture. L'utilisateur ouvre la facture pré-remplie, la vérifie et l'émet lui-même.",
  input_schema: {
    type: "object",
    properties: { quoteId: { type: "string" } },
    required: ["quoteId"],
    additionalProperties: false,
  },
  input: z.object({ quoteId: z.string().max(100) }).strict(),
  async run({ quoteId }, ctx) {
    const quote = await ctx.prisma.devis.findFirst({
      where: { id: quoteId, userId: ctx.userId },
      select: { id: true, number: true, status: true, amountCts: true, currency: true, client: { select: { name: true } }, facture: { select: { number: true } } },
    });
    if (!quote) return fail("Devis introuvable sur ce compte.");
    if (quote.status !== "ACCEPTED") return fail(`Le devis ${quote.number} est ${statusLabel("devis", quote.status)} : seul un devis accepté se facture.`);
    if (quote.facture) return fail(`Le devis ${quote.number} est déjà facturé par ${quote.facture.number}.`);
    const proposal: InvoiceProposal = {
      kind: "invoice_from_quote",
      quoteId: quote.id,
      number: quote.number,
      clientName: quote.client.name,
      amount: fromCents(quote.amountCts),
      currency: quote.currency,
    };
    return { content: `Facture prête à créer depuis ${quote.number}. L'utilisateur voit une carte « Créer la facture ».`, proposal };
  },
};

export const OTARIE_TOOLS: ToolDefinition[] = [
  searchClients, listQuotes, listInvoices, getDocument, accountSummary, priceHistory,
  proposeQuote, proposeReminder, proposeInvoice,
];

const BY_NAME = new Map(OTARIE_TOOLS.map((tool) => [tool.name, tool]));

// Définitions envoyées au modèle : ordre et contenu fixes (cache de prompt).
export function otarieToolParams(): Anthropic.Tool[] {
  return OTARIE_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.input_schema,
    eager_input_streaming: true,
  }));
}

// Exécute un appel d'outil. L'entrée vient du modèle : elle est validée avant
// tout accès à la base, et une erreur devient un résultat d'erreur lisible.
export async function runOtarieTool(name: string, input: unknown, ctx: OtarieToolContext): Promise<ToolOutcome> {
  const tool = BY_NAME.get(name);
  if (!tool) return fail(`Outil inconnu : ${name}.`);
  const parsed = tool.input.safeParse(input ?? {});
  if (!parsed.success) {
    return fail(JSON.stringify({ INVALID_INPUT: parsed.error.issues.map((issue) => `${issue.path.join(".") || "entrée"} : ${issue.message}`) }));
  }
  try {
    return await tool.run(parsed.data, ctx);
  } catch {
    return fail("Lecture impossible pour le moment. Réessaie ou continue sans cette information.");
  }
}

