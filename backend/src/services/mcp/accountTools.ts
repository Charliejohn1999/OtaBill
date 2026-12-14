import type { PrismaClient } from "@prisma/client";
import type { FastifyBaseLogger } from "fastify";
import { z } from "zod";
import { createDraftInvoice, createDraftQuote, DRAFT_DUE_MODES, DraftDocumentError } from "../../domain/draftDocuments.js";
import { quoteExpiry } from "../../domain/followUp.js";
import { fromCents, fromMilli, lineTotalCents } from "../../domain/money.js";
import { statusLabel } from "../../domain/status.js";
import { UNIT_CODES, unitLabel } from "../../domain/units.js";
import { computeVatTotals } from "../../domain/vat.js";
import { DocumentNumberCollisionError } from "../../utils/documentNumbers.js";
import { computeAccountReview } from "../accountReview.js";
import type { OAuthScope } from "../oauth.js";
import { DOCUMENT_UI_URI, REVIEW_UI_URI } from "./ui.js";

// Outils propres à la connexion MCP (docs/mcp.md), absents du chat Otarie :
// - création de BROUILLONS (client, devis, facture) sous l'autorisation
//   « otabill:write », que l'utilisateur active lui-même à la connexion ;
// - bilan du compte (lecture).
// Garde-fous (docs/ai-safety.md) : filtrage par tenant, statut DRAFT imposé,
// aucune émission, aucun envoi, aucune modification ni suppression, plafond
// de créations par connexion, résultats sans donnée de contact.

export type McpToolContext = { prisma: PrismaClient; userId: string; frontendUrl: string; now: Date; log?: FastifyBaseLogger };
export type McpToolOutcome = { content: string; isError?: boolean; structured?: Record<string, unknown> };
export type McpOwnTool = {
  name: string;
  title: string;
  scope: OAuthScope;
  description: string;
  inputSchema: Record<string, unknown>;
  input: z.ZodTypeAny;
  uiResource?: string;
  run: (input: any, ctx: McpToolContext) => Promise<McpToolOutcome>;
};

const fail = (message: string): McpToolOutcome => ({ content: message, isError: true });
const iso = (date: Date | null | undefined) => (date ? date.toISOString().slice(0, 10) : null);
const baseUrl = (frontendUrl: string) => frontendUrl.replace(/\/+$/, "");

const lineSchema = {
  type: "object",
  properties: {
    label: { type: "string", description: "Intitulé de la prestation" },
    description: { type: "string", description: "Détail ; une ligne par point pour une liste à puces" },
    quantity: { type: "number", exclusiveMinimum: 0 },
    unitPrice: { type: "number", minimum: 0, description: "Prix unitaire hors taxes, dans la devise du compte" },
    unit: { type: "string", enum: [...UNIT_CODES], description: "flat = forfait (défaut), hour, minute, day, unit" },
  },
  required: ["label", "quantity", "unitPrice"],
  additionalProperties: false,
};
const lineInput = z.object({
  label: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).optional(),
  quantity: z.number().positive().max(1_000_000),
  unitPrice: z.number().min(0).max(10_000_000),
  unit: z.enum(UNIT_CODES as [string, ...string[]]).optional(),
}).strict();
const text = (max: number) => z.string().trim().max(max).optional();

// Vue d'un document pour l'assistant et pour l'aperçu affiché dans le client
// MCP. Jamais d'email, de téléphone, d'adresse ni d'IBAN.
export async function documentView(prisma: PrismaClient, userId: string, type: "quote" | "invoice", where: { id?: string; number?: string }, frontendUrl: string) {
  const filter = { userId, ...(where.id ? { id: where.id } : { number: { equals: String(where.number).trim(), mode: "insensitive" as const } }) };
  const lines = { orderBy: { id: "asc" as const }, select: { label: true, description: true, quantityMilli: true, unitPriceCts: true, unit: true, vatRatePpm: true } };
  const common = { id: true, number: true, status: true, amountCts: true, currency: true, subtitle: true, payment: true, issueDate: true, createdAt: true, client: { select: { name: true, city: true } }, lines };
  const quote = type === "quote" ? await prisma.devis.findFirst({ where: filter, select: { ...common, validityMode: true, validityDate: true } }) : null;
  const invoice = type === "invoice" ? await prisma.facture.findFirst({ where: filter, select: { ...common, kind: true, dueDate: true, due: true, paidAt: true } }) : null;
  const doc = quote ?? invoice;
  if (!doc) return null;
  const issuer = await prisma.user.findUnique({ where: { id: userId }, select: { company: true, name: true } });
  const totals = computeVatTotals(doc.lines);
  const kindLabel = type === "quote" ? "Devis" : invoice?.kind === "CREDIT_NOTE" ? "Avoir" : "Facture";
  return {
    view: "document" as const,
    type,
    kind: kindLabel,
    id: doc.id,
    number: doc.number,
    status: statusLabel(type === "quote" ? "devis" : "facture", doc.status),
    draft: doc.status === "DRAFT",
    title: doc.subtitle?.trim() || null,
    date: iso(doc.issueDate ?? doc.createdAt),
    issuer: issuer?.company?.trim() || issuer?.name || "",
    client: { name: doc.client.name, city: doc.client.city },
    currency: doc.currency,
    lines: doc.lines.map((line) => ({
      label: line.label,
      description: line.description,
      quantity: fromMilli(line.quantityMilli),
      unit: unitLabel(line.unit),
      unitPrice: fromCents(line.unitPriceCts),
      total: fromCents(lineTotalCents(line.quantityMilli, line.unitPriceCts)),
    })),
    subtotal: fromCents(totals.netCts),
    vat: totals.byRate.map((entry) => ({ ratePercent: entry.ratePpm / 10_000, base: fromCents(entry.baseCts), amount: fromCents(entry.vatCts) })),
    total: fromCents(doc.amountCts),
    validUntil: quote ? iso(quoteExpiry(quote)) : null,
    dueOn: invoice ? iso(invoice.dueDate) : null,
    dueLabel: invoice && !invoice.dueDate ? invoice.due : null,
    paidOn: invoice ? iso(invoice.paidAt) : null,
    paymentTerms: doc.payment,
    url: `${baseUrl(frontendUrl)}/${type === "quote" ? "devis" : "factures"}/${encodeURIComponent(doc.id)}`,
  };
}

export type DocumentView = NonNullable<Awaited<ReturnType<typeof documentView>>>;

function createdOutcome(view: DocumentView): McpToolOutcome {
  const vat = view.vat.reduce((sum, entry) => sum + entry.amount, 0);
  return {
    content: [
      `Brouillon de ${view.type === "quote" ? "devis" : "facture"} ${view.number} créé pour ${view.client.name} : ${view.lines.length} ligne(s), total ${view.total} ${view.currency}${vat ? ` (dont ${Math.round(vat * 100) / 100} de TVA)` : ""}.`,
      "C'est un brouillon : rien n'est émis ni envoyé, et l'utilisateur peut encore tout modifier ou le supprimer.",
      `Lien à lui donner pour le relire${view.type === "quote" ? " et l'envoyer" : ", l'émettre et l'envoyer"} dans OtaBill : ${view.url}`,
      `Identifiant : ${view.id}.`,
    ].join(" "),
    structured: view,
  };
}

async function guarded(run: () => Promise<McpToolOutcome>): Promise<McpToolOutcome> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof DraftDocumentError) return fail(error.message);
    if (error instanceof DocumentNumberCollisionError) return fail("Le numéro du document n'a pas pu être réservé. Réessaie une fois.");
    throw error;
  }
}

const createClient: McpOwnTool = {
  name: "create_client",
  title: "Créer un client",
  scope: "otabill:write",
  description: "Crée une fiche client dans OtaBill. À n'utiliser que si l'utilisateur le demande et après avoir vérifié avec search_clients que le client n'existe pas déjà. Ne modifie ni ne supprime aucun client existant.",
  inputSchema: {
    type: "object",
    properties: {
      name: { type: "string", description: "Nom affiché du client (personne ou entreprise)" },
      companyName: { type: "string", description: "Raison sociale, si différente du nom" },
      contact: { type: "string", description: "Personne de contact" },
      email: { type: "string" },
      phone: { type: "string" },
      addressLine1: { type: "string", description: "Rue et numéro" },
      postalCode: { type: "string" },
      city: { type: "string" },
      country: { type: "string", description: "Pays en toutes lettres, par exemple Suisse" },
      vatNumber: { type: "string" },
      allowDuplicate: { type: "boolean", description: "À true seulement si l'utilisateur confirme vouloir un second client du même nom" },
    },
    required: ["name"],
    additionalProperties: false,
  },
  input: z.object({
    name: z.string().trim().min(1).max(160),
    companyName: text(160),
    contact: text(160),
    email: z.string().trim().max(254).email().optional(),
    phone: text(40),
    addressLine1: text(200),
    postalCode: text(20),
    city: text(120),
    country: text(80),
    vatNumber: text(40),
    allowDuplicate: z.boolean().optional(),
  }).strict(),
  async run({ allowDuplicate, ...input }, ctx) {
    if (!allowDuplicate) {
      const existing = await ctx.prisma.client.findFirst({
        where: { userId: ctx.userId, name: { equals: input.name, mode: "insensitive" } },
        select: { id: true, name: true, city: true },
      });
      if (existing) {
        return fail(`Un client « ${existing.name} »${existing.city ? ` (${existing.city})` : ""} existe déjà, identifiant ${existing.id}. Utilise-le, ou demande à l'utilisateur s'il veut vraiment un doublon (allowDuplicate).`);
      }
    }
    const client = await ctx.prisma.client.create({
      data: {
        userId: ctx.userId,
        name: input.name,
        companyName: input.companyName || input.name,
        contact: input.contact || null,
        email: input.email || null,
        phone: input.phone || null,
        address: input.addressLine1 || null,
        addressLine1: input.addressLine1 || null,
        postalCode: input.postalCode || null,
        city: input.city || null,
        country: input.country || null,
        vatNumber: input.vatNumber || null,
      },
      select: { id: true, name: true, city: true, country: true },
    });
    const url = `${baseUrl(ctx.frontendUrl)}/clients/${encodeURIComponent(client.id)}`;
    return { content: `Client « ${client.name} » créé, identifiant ${client.id}. Fiche à compléter ou corriger dans OtaBill : ${url}` };
  },
};

const createQuote: McpOwnTool = {
  name: "create_quote",
  title: "Créer un brouillon de devis",
  scope: "otabill:write",
  uiResource: DOCUMENT_UI_URI,
  description: "Crée un devis en BROUILLON dans OtaBill et en affiche l'aperçu. À n'utiliser que si l'utilisateur demande de créer le devis. Le client doit exister (search_clients, sinon create_client). Prix hors taxes dans la devise du compte ; la TVA du compte est appliquée automatiquement. Le devis n'est ni envoyé ni accepté : l'utilisateur le relit et l'envoie lui-même dans OtaBill. Vérifie les prix habituels avec search_price_history quand l'utilisateur ne les donne pas.",
  inputSchema: {
    type: "object",
    properties: {
      clientId: { type: "string", description: "Identifiant du client (search_clients ou create_client)" },
      title: { type: "string", description: "Objet du devis, court" },
      clientReference: { type: "string", description: "Référence du client (bon de commande), si elle existe" },
      validity: { type: "string", enum: ["ONE_MONTH", "ONE_WEEK", "RECEPTION"], description: "Durée de validité ; un mois par défaut" },
      lines: { type: "array", minItems: 1, maxItems: 30, items: lineSchema },
    },
    required: ["clientId", "title", "lines"],
    additionalProperties: false,
  },
  input: z.object({
    clientId: z.string().min(1).max(100),
    title: z.string().trim().min(1).max(160),
    clientReference: text(100),
    validity: z.enum(["ONE_MONTH", "ONE_WEEK", "RECEPTION"]).optional(),
    lines: z.array(lineInput).min(1).max(30),
  }).strict(),
  run: (input, ctx) => guarded(async () => {
    const id = await createDraftQuote(ctx, { clientId: input.clientId, title: input.title, clientReference: input.clientReference, validityMode: input.validity, lines: input.lines });
    const view = await documentView(ctx.prisma, ctx.userId, "quote", { id }, ctx.frontendUrl);
    return view ? createdOutcome(view) : fail("Le devis a été créé mais n'a pas pu être relu.");
  }),
};

const createInvoice: McpOwnTool = {
  name: "create_invoice",
  title: "Créer un brouillon de facture",
  scope: "otabill:write",
  uiResource: DOCUMENT_UI_URI,
  description: "Crée une facture en BROUILLON dans OtaBill et en affiche l'aperçu. À n'utiliser que si l'utilisateur demande de créer la facture. Donne soit un client et des lignes, soit quoteId pour facturer un devis accepté (ses lignes sont reprises si tu n'en donnes pas). La facture n'est ni émise ni envoyée : pas de numéro définitif ni de valeur légale tant que l'utilisateur ne l'émet pas lui-même dans OtaBill.",
  inputSchema: {
    type: "object",
    properties: {
      clientId: { type: "string", description: "Identifiant du client ; inutile avec quoteId" },
      quoteId: { type: "string", description: "Identifiant d'un devis accepté et pas encore facturé" },
      title: { type: "string", description: "Objet de la facture, court" },
      dueMode: { type: "string", enum: [...DRAFT_DUE_MODES], description: "Échéance : RECEPTION (défaut) ou NET_15, NET_30, NET_45, NET_60 jours" },
      lines: { type: "array", minItems: 1, maxItems: 30, items: lineSchema },
    },
    additionalProperties: false,
  },
  input: z.object({
    clientId: z.string().min(1).max(100).optional(),
    quoteId: z.string().min(1).max(100).optional(),
    title: text(160),
    dueMode: z.enum(DRAFT_DUE_MODES as [string, ...string[]]).optional(),
    lines: z.array(lineInput).min(1).max(30).optional(),
  }).strict().refine((value) => value.clientId || value.quoteId, "Donne un client (clientId) ou un devis accepté (quoteId)."),
  run: (input, ctx) => guarded(async () => {
    const id = await createDraftInvoice(ctx, input);
    const view = await documentView(ctx.prisma, ctx.userId, "invoice", { id }, ctx.frontendUrl);
    return view ? createdOutcome(view) : fail("La facture a été créée mais n'a pas pu être relue.");
  }),
};

const accountReview: McpOwnTool = {
  name: "get_account_review",
  title: "Bilan complet du compte",
  scope: "otabill:read",
  uiResource: REVIEW_UI_URI,
  description: "Bilan de l'activité pour donner un avis à l'utilisateur : chiffre facturé et encaissé mois par mois sur douze mois et comparaison avec les douze précédents, encours par ancienneté de retard, délais de paiement, taux d'acceptation des devis, devis acceptés non facturés, poids des principaux clients, clients inactifs, brouillons oubliés, profil incomplet et liste de points d'attention déjà calculés. À utiliser pour « fais-moi le bilan », « comment va mon activité », « donne-moi ton avis sur mon compte ». Complète avec list_invoices ou list_quotes pour le détail.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  input: z.object({}).strict(),
  async run(_input, ctx) {
    const review = await computeAccountReview(ctx.prisma, ctx.userId, ctx.now);
    return { content: JSON.stringify(review), structured: { view: "review", ...review } };
  },
};

export const MCP_OWN_TOOLS: McpOwnTool[] = [accountReview, createClient, createQuote, createInvoice];

export async function runOwnTool(tool: McpOwnTool, input: unknown, ctx: McpToolContext): Promise<McpToolOutcome> {
  const parsed = tool.input.safeParse(input ?? {});
  if (!parsed.success) {
    return fail(`Entrée invalide : ${parsed.error.issues.map((issue) => `${issue.path.join(".") || "entrée"} : ${issue.message}`).join(" ; ").slice(0, 600)}`);
  }
  return tool.run(parsed.data, ctx);
}
