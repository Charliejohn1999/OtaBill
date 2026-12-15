import { createHmac, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { FastifyBaseLogger } from "fastify";
import { z } from "zod";
import { config } from "../../config.js";
import { createDraftInvoice, createDraftQuote, DRAFT_DUE_MODES, DraftDocumentError, updateDraftDocument } from "../../domain/draftDocuments.js";
import { IssueInProgressError, IssueValidationError, issueFactureIfNeeded } from "../../domain/issuance.js";
import { SendDocumentError } from "../../domain/sendDocument.js";
import { notifyAssistantAction } from "../../domain/assistantActionEmails.js";
import { deliverInvoiceEmail, deliverQuoteEmail, InvoiceArtifactMissingError } from "../documentDelivery.js";
import { createMailer, type Mailer } from "../mailer.js";
import { generateDocumentPdf, PDF_DATA_REJECTED_MESSAGE, PdfDataRejectedError, PdfServiceError } from "../pdfService.js";
import { quoteExpiry } from "../../domain/validity.js";
import { fromCents, fromMilli, lineTotalCents } from "../../domain/money.js";
import { statusLabel } from "../../domain/status.js";
import { storedCountry } from "../../countries/index.js";
import { UNIT_CODES, unitLabel } from "../../domain/units.js";
import { InputLimitError, MAX_LINE_QUANTITY, MAX_LINE_UNIT_PRICE } from "../../domain/limits.js";
import { computeVatTotals } from "../../domain/vat.js";
import { DocumentNumberCollisionError } from "../../utils/documentNumbers.js";
import { computeAccountReview } from "../accountReview.js";
import type { OAuthScope } from "../oauth.js";
import { DOCUMENT_UI_URI, REVIEW_UI_URI } from "./ui.js";

// Outils propres à la connexion MCP (docs/mcp.md), absents du chat Otarie :
// - création de BROUILLONS (client, devis, facture) sous l'autorisation
//   « otabill:write », que l'utilisateur active lui-même à la connexion ;
// - bilan du compte (lecture).
//
// Deux outils sont réservés à l'aperçu (`appOnly`) : l'assistant ne les voit
// pas, seul un geste de l'utilisateur dans la vue les déclenche.
// - update_draft : corriger les lignes d'un brouillon (« otabill:write ») ;
// - confirm_document : émettre une facture ou envoyer un document au client
//   (« otabill:act »), avec un ticket signé que seule la vue reçoit.
// Garde-fous (docs/ai-safety.md) : filtrage par tenant, statut DRAFT imposé à
// la création, aucune suppression, aucun encaissement, plafond d'écritures
// par connexion, résultats sans donnée de contact.

export type McpToolContext = {
  prisma: PrismaClient;
  userId: string;
  frontendUrl: string;
  now: Date;
  log?: FastifyBaseLogger;
  scopes?: readonly OAuthScope[];
  // Identité de la connexion : lie les tickets d'action à leur émetteur.
  grantId?: string;
  // Nom que l'application connectée a déclaré (affiché, jamais vérifié).
  clientName?: string;
  // Le client a déclaré savoir afficher les aperçus (MCP Apps).
  appsUi?: boolean;
  // Remplaçables dans les tests.
  mailer?: Mailer;
  renderQuotePdf?: (prisma: any, userId: string, devisId: string) => Promise<Buffer>;
  renderInvoicePdf?: (prisma: any, userId: string, factureId: string, source: any) => Promise<Buffer>;
};
export type McpToolOutcome = { content: string; isError?: boolean; structured?: Record<string, unknown>; meta?: Record<string, unknown> };
export type McpOwnTool = {
  name: string;
  title: string;
  scope: OAuthScope;
  description: string;
  inputSchema: Record<string, unknown>;
  input: z.ZodTypeAny;
  uiResource?: string;
  // Réservé à l'aperçu : jamais proposé à l'assistant.
  appOnly?: boolean;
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
  quantity: z.number().positive().max(MAX_LINE_QUANTITY),
  unitPrice: z.number().min(0).max(MAX_LINE_UNIT_PRICE),
  unit: z.enum(UNIT_CODES as [string, ...string[]]).optional(),
}).strict();
const text = (max: number) => z.string().trim().max(max).optional();

// Vue d'un document pour l'assistant et pour l'aperçu affiché dans le client
// MCP. Jamais d'email, de téléphone, d'adresse ni d'IBAN.
export async function documentView(prisma: PrismaClient, userId: string, type: "quote" | "invoice", where: { id?: string; number?: string }, frontendUrl: string) {
  const filter = { userId, ...(where.id ? { id: where.id } : { number: { equals: String(where.number).trim(), mode: "insensitive" as const } }) };
  const lines = { orderBy: { id: "asc" as const }, select: { label: true, description: true, quantityMilli: true, unitPriceCts: true, unit: true, vatRateCode: true, vatRatePpm: true } };
  const common = { id: true, number: true, status: true, version: true, amountCts: true, currency: true, subtitle: true, payment: true, issueDate: true, createdAt: true, client: { select: { name: true, city: true } }, lines };
  const quote = type === "quote" ? await prisma.devis.findFirst({ where: filter, select: { ...common, date: true, validityMode: true, validityDate: true } }) : null;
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
    state: doc.status,
    version: doc.version,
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
      unitCode: line.unit ?? "flat",
      vatRateCode: line.vatRateCode,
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

// --- Tickets d'action -------------------------------------------------------
// Un ticket autorise « émettre » ou « envoyer » pour UN document, dans UNE
// version, par UNE connexion, pendant 30 minutes. Il voyage dans `_meta` du
// résultat, que l'hôte remet à la vue et non à l'assistant : c'est une
// seconde barrière, en plus de la visibilité « app » de l'outil.
const TICKET_TTL_MS = 30 * 60_000;
const ticketSignature = (parts: Array<string | number>) => createHmac("sha256", config.publicLinkSecret).update(["mcp-action", ...parts].join("|")).digest("base64url");
const ticketOwner = (ctx: McpToolContext) => ctx.grantId ?? `user:${ctx.userId}`;

export function mintActionTicket(ctx: McpToolContext, type: string, id: string, version: number) {
  const expires = ctx.now.getTime() + TICKET_TTL_MS;
  return `${expires}.${ticketSignature([ticketOwner(ctx), type, id, version, expires])}`;
}

export function checkActionTicket(ctx: McpToolContext, ticket: string, type: string, id: string, version: number) {
  const [rawExpires, signature = ""] = ticket.split(".");
  const expires = Number(rawExpires);
  if (!Number.isSafeInteger(expires) || expires < ctx.now.getTime() || expires > ctx.now.getTime() + TICKET_TTL_MS) return false;
  const expected = Buffer.from(ticketSignature([ticketOwner(ctx), type, id, version, expires]));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// Fiche créée par un assistant connecté et pas encore vérifiée par
// l'utilisateur dans OtaBill (audit de décembre 2026, IA-01).
export const clientNeedsReview = (client: { assistantCreatedAt?: Date | null; assistantReviewedAt?: Date | null } | null | undefined) =>
  Boolean(client?.assistantCreatedAt && !client.assistantReviewedAt);
const clientUrl = (frontendUrl: string, id: string) => `${baseUrl(frontendUrl)}/clients/${encodeURIComponent(id)}`;
const REVIEW_FIRST = (url: string) => `Ce client a été créé par l'assistant et sa fiche n'a pas encore été vérifiée. Ouvre-la dans OtaBill, vérifie son adresse e-mail et confirme la fiche, puis recharge l'aperçu : ${url}`;

const maskEmail = (email: string | null | undefined) => {
  const [local, domain] = (email ?? "").trim().split("@");
  return local && domain ? `${local.slice(0, 1)}•••@${domain}` : null;
};

// Ce que la vue a le droit de faire sur ce document, pour cette connexion.
// Rien n'est proposé à un client qui n'a pas déclaré les aperçus.
async function viewMeta(view: DocumentView, ctx: McpToolContext) {
  const scopes = ctx.scopes ?? [];
  if (!ctx.appsUi) return undefined;
  const canEdit = view.draft && view.kind !== "Avoir" && scopes.includes("otabill:write");
  const actions: string[] = [];
  if (scopes.includes("otabill:act") && view.kind !== "Avoir") {
    if (view.type === "quote" && view.state === "DRAFT") actions.push("send");
    if (view.type === "invoice" && view.state === "DRAFT") actions.push("issue");
    if (view.type === "invoice" && view.state === "ISSUED") actions.push("send");
  }
  if (!canEdit && !actions.length) return undefined;
  let recipient: string | null = null;
  let review: { clientUrl: string } | null = null;
  if (actions.length) {
    const client = { select: { id: true, email: true, assistantCreatedAt: true, assistantReviewedAt: true } };
    const owner = view.type === "quote"
      ? await ctx.prisma.devis.findFirst({ where: { id: view.id, userId: ctx.userId }, select: { client } })
      : await ctx.prisma.facture.findFirst({ where: { id: view.id, userId: ctx.userId }, select: { client } });
    recipient = maskEmail(owner?.client.email);
    if (owner && clientNeedsReview(owner.client)) review = { clientUrl: clientUrl(ctx.frontendUrl, owner.client.id) };
  }
  return {
    otabill: {
      canEdit,
      actions,
      // Adresse masquée : la vue confirme le destinataire sans l'exposer.
      recipient,
      // Fiche créée par un assistant, pas encore vérifiée : la vue renvoie
      // vers OtaBill au lieu de proposer l'envoi.
      ...(review ? { review: true, clientUrl: review.clientUrl } : {}),
      ...(actions.length ? { ticket: mintActionTicket(ctx, view.type, view.id, view.version) } : {}),
    },
  };
}

async function viewOutcome(view: DocumentView, ctx: McpToolContext, content: string): Promise<McpToolOutcome> {
  return { content, structured: view, meta: await viewMeta(view, ctx) };
}

// Aperçu d'un document existant (get_document), avec les actions permises.
export async function documentOutcomeMeta(view: DocumentView, ctx: McpToolContext) {
  return viewMeta(view, ctx);
}

function createdOutcome(view: DocumentView): McpToolOutcome {
  const vat = view.vat.reduce((sum, entry) => sum + entry.amount, 0);
  return {
    content: [
      `Brouillon de ${view.type === "quote" ? "devis" : "facture"}${view.number ? ` ${view.number}` : ""} créé pour ${view.client.name} : ${view.lines.length} ligne(s), total ${view.total} ${view.currency}${vat ? ` (dont ${Math.round(vat * 100) / 100} de TVA)` : ""}.`,
      "C'est un brouillon : rien n'est émis ni envoyé, et l'utilisateur peut encore tout modifier ou le supprimer.",
      ...(view.type === "invoice" ? ["Une facture n'a pas de numéro tant qu'elle est en brouillon : il est attribué quand l'utilisateur l'émet."] : []),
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
    if (error instanceof DraftDocumentError || error instanceof InputLimitError) return fail(error.message);
    if (error instanceof DocumentNumberCollisionError) return fail("Le numéro du document n'a pas pu être réservé. Réessaie une fois.");
    if (error instanceof IssueValidationError) return fail(`Émission impossible : ${error.issues.join(" ; ")}`);
    if (error instanceof IssueInProgressError) return fail(error.message);
    if (error instanceof PdfDataRejectedError) return fail(PDF_DATA_REJECTED_MESSAGE);
    if (error instanceof PdfServiceError) return fail("Le service PDF ne répond pas. Réessaie dans un instant.");
    if (error instanceof SendDocumentError || error instanceof InvoiceArtifactMissingError) return fail(error.message);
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
      individual: { type: "boolean", description: "À true si le client est une personne privée et non une entreprise" },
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
    individual: z.boolean().optional(),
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
        country: storedCountry(input.country),
        vatNumber: input.vatNumber || null,
        // Personne privée : jamais de recherche de site ou de logo (SEC-04).
        isIndividual: Boolean(input.individual),
        // À vérifier par l'utilisateur dans OtaBill avant tout envoi depuis
        // une connexion (IA-01).
        assistantCreatedAt: ctx.now,
        assistantName: (ctx.clientName ?? "").replace(/\s+/g, " ").trim().slice(0, 80) || null,
      },
      select: { id: true, name: true, city: true, country: true },
    });
    const url = clientUrl(ctx.frontendUrl, client.id);
    return { content: `Client « ${client.name} » créé, identifiant ${client.id}. L'utilisateur doit vérifier cette fiche dans OtaBill (adresse e-mail comprise) avant qu'un document puisse lui être envoyé depuis l'aperçu : ${url}` };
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
    return view ? { ...createdOutcome(view), meta: await viewMeta(view, ctx) } : fail("Le devis a été créé mais n'a pas pu être relu.");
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
    return view ? { ...createdOutcome(view), meta: await viewMeta(view, ctx) } : fail("La facture a été créée mais n'a pas pu être relue.");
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

const documentRef = { type: z.enum(["quote", "invoice"]), id: z.string().min(1).max(100), version: z.number().int().min(0) };
const documentRefSchema = {
  type: { type: "string", enum: ["quote", "invoice"] },
  id: { type: "string" },
  version: { type: "integer", minimum: 0, description: "Version affichée dans l'aperçu" },
};

const updateDraft: McpOwnTool = {
  name: "update_draft",
  title: "Corriger un brouillon depuis l'aperçu",
  scope: "otabill:write",
  uiResource: DOCUMENT_UI_URI,
  appOnly: true,
  description: "Réservé à l'aperçu OtaBill : remplace l'objet et les lignes d'un brouillon de devis ou de facture quand l'utilisateur enregistre ses corrections.",
  inputSchema: {
    type: "object",
    properties: {
      ...documentRefSchema,
      title: { type: "string" },
      lines: { type: "array", minItems: 1, maxItems: 30, items: { ...lineSchema, properties: { ...lineSchema.properties, vatRateCode: { type: "string" } } } },
    },
    required: ["type", "id", "version", "lines"],
    additionalProperties: false,
  },
  input: z.object({
    ...documentRef,
    title: z.string().trim().max(160).optional(),
    lines: z.array(lineInput.extend({ vatRateCode: z.string().max(30).nullish() })).min(1).max(30),
  }).strict(),
  run: (input, ctx) => guarded(async () => {
    const id = await updateDraftDocument(ctx, input);
    const view = await documentView(ctx.prisma, ctx.userId, input.type, { id }, ctx.frontendUrl);
    if (!view) return fail("Le brouillon a été enregistré mais n'a pas pu être relu.");
    return viewOutcome(view, ctx, `Brouillon${view.number ? ` ${view.number}` : ""} corrigé par l'utilisateur depuis l'aperçu : ${view.lines.length} ligne(s), total ${view.total} ${view.currency}.`);
  }),
};

const confirmDocument: McpOwnTool = {
  name: "confirm_document",
  title: "Émettre ou envoyer depuis l'aperçu",
  scope: "otabill:act",
  uiResource: DOCUMENT_UI_URI,
  appOnly: true,
  description: "Réservé à l'aperçu OtaBill : exécute le geste que l'utilisateur vient de confirmer dans la vue (émettre une facture, ou envoyer un devis ou une facture émise à son client). Exige le ticket remis à la vue.",
  inputSchema: {
    type: "object",
    properties: { ...documentRefSchema, action: { type: "string", enum: ["issue", "send"] }, ticket: { type: "string" } },
    required: ["type", "id", "version", "action", "ticket"],
    additionalProperties: false,
  },
  input: z.object({ ...documentRef, action: z.enum(["issue", "send"]), ticket: z.string().min(10).max(200) }).strict(),
  run: (input, ctx) => guarded(async () => {
    const { type, id, version, action } = input as { type: "quote" | "invoice"; id: string; version: number; action: "issue" | "send" };
    if (!checkActionTicket(ctx, input.ticket, type, id, version)) {
      return fail("Cette confirmation n'est plus valable. Recharge l'aperçu du document, puis confirme à nouveau.");
    }
    const before = await documentView(ctx.prisma, ctx.userId, type, { id }, ctx.frontendUrl);
    if (!before) return fail("Document introuvable sur ce compte.");
    // On n'émet et n'envoie que ce que l'utilisateur a sous les yeux.
    if (before.version !== version) return fail("Ce document a changé depuis l'affichage. Recharge l'aperçu avant de confirmer.");
    if (before.kind === "Avoir") return fail("Les avoirs se gèrent dans OtaBill.");

    let done = "";
    if (action === "issue") {
      if (type !== "invoice" || before.state !== "DRAFT") return fail("Seule une facture en brouillon peut être émise.");
      const render = ctx.renderInvoicePdf ?? (async (prisma: any, userId: string, factureId: string, issuanceSource: any) =>
        (await generateDocumentPdf(prisma, { userId, docType: "facture", docId: factureId, issuanceSource })).buffer);
      const issued = await issueFactureIfNeeded(ctx.prisma, ctx.userId, id, (snapshot) => render(ctx.prisma, ctx.userId, id, snapshot), "user");
      if (!issued) return fail("Document introuvable sur ce compte.");
      done = `Facture ${issued.number} émise par l'utilisateur depuis l'aperçu. Elle n'est pas encore envoyée.`;
    } else {
      const mailer = ctx.mailer ?? createMailer();
      // Clé stable par version : un double clic n'envoie pas deux emails.
      const idempotencyKey = `mcp-send-${id}-${version}`;
      if (type === "quote") {
        if (before.state !== "DRAFT") return fail("Ce devis a déjà été envoyé. Les renvois se font dans OtaBill.");
        const devis = await ctx.prisma.devis.findFirst({ where: { id, userId: ctx.userId }, include: { client: true } });
        if (!devis) return fail("Document introuvable sur ce compte.");
        if (clientNeedsReview(devis.client)) return fail(REVIEW_FIRST(clientUrl(ctx.frontendUrl, devis.client.id)));
        const renderPdf = ctx.renderQuotePdf ?? (async (prisma: any, userId: string, devisId: string) =>
          (await generateDocumentPdf(prisma, { userId, docType: "devis", docId: devisId })).buffer);
        const { record, sent } = await deliverQuoteEmail({ prisma: ctx.prisma, mailer, renderPdf }, ctx.userId, devis, idempotencyKey);
        if (!sent) return fail(undelivered(record, "Le devis reste en brouillon."));
        done = `Devis ${before.number} envoyé au client par l'utilisateur depuis l'aperçu.`;
      } else {
        if (before.state !== "ISSUED") return fail("Seule une facture émise et pas encore envoyée peut être envoyée ici.");
        const facture = await ctx.prisma.facture.findFirst({ where: { id, userId: ctx.userId }, include: { client: true } });
        if (!facture) return fail("Document introuvable sur ce compte.");
        if (clientNeedsReview(facture.client)) return fail(REVIEW_FIRST(clientUrl(ctx.frontendUrl, facture.client.id)));
        const { record, sent } = await deliverInvoiceEmail({ prisma: ctx.prisma, mailer }, ctx.userId, facture, idempotencyKey);
        if (!sent) return fail(undelivered(record, "La facture reste émise, non envoyée."));
        done = `Facture ${before.number} envoyée au client par l'utilisateur depuis l'aperçu.`;
      }
    }
    // Le titulaire du compte est prévenu dans sa boîte, hors de l'hôte : si
    // ce geste n'est pas le sien, il l'apprend tout de suite (IA-01).
    await notifyAssistantAction(
      { prisma: ctx.prisma, mailer: ctx.mailer ?? createMailer(), frontendUrl: ctx.frontendUrl, log: ctx.log },
      { userId: ctx.userId, action, docType: type, docId: id, version, appName: ctx.clientName ?? "", at: ctx.now },
    );
    const view = await documentView(ctx.prisma, ctx.userId, type, { id }, ctx.frontendUrl);
    return view ? viewOutcome(view, ctx, done) : { content: done };
  }),
};

// Un résultat inconnu chez le fournisseur ne se rejoue pas : l'email est
// peut-être parti, on renvoie vers OtaBill plutôt que risquer un doublon.
function undelivered(record: { status?: string; error?: string | null } | null | undefined, kept: string): string {
  if (record?.status === "unknown" || record?.status === "sending") {
    return `L'envoi n'a pas pu être confirmé. ${kept} Vérifie dans OtaBill avant de réessayer.`;
  }
  // `record.error` est déjà une phrase complète, écrite pour l'utilisateur.
  return `${record?.error || "L'e-mail n'est pas parti."} ${kept}`;
}

export const MCP_OWN_TOOLS: McpOwnTool[] = [accountReview, createClient, createQuote, createInvoice, updateDraft, confirmDocument];

export async function runOwnTool(tool: McpOwnTool, input: unknown, ctx: McpToolContext): Promise<McpToolOutcome> {
  const parsed = tool.input.safeParse(input ?? {});
  if (!parsed.success) {
    return fail(`Entrée invalide : ${parsed.error.issues.map((issue) => `${issue.path.join(".") || "entrée"} : ${issue.message}`).join(" ; ").slice(0, 600)}`);
  }
  return tool.run(parsed.data, ctx);
}
