import { recordPdfAttempt } from "./runtimeMetrics.js";
import type { PrismaClient } from "@prisma/client";
import type { IssuanceSource } from "../domain/issuance.js";
import { createHash } from "node:crypto";
import { config } from "../config.js";
import { fromCents, fromMilli, lineTotalCents } from "../domain/money.js";
import { documentPdfFilename } from "../domain/documentFile.js";
import { countryName, documentIdLabelFor, documentLegalMention, documentVatMention, packFor, paymentLabelsFor } from "../countries/index.js";
import type { CountryPack, PaymentSectionSpec } from "../countries/types.js";
import { toCents, toMilli } from "../domain/money.js";
import { assignVatRates, computeVatTotals, type VatLine } from "../domain/vat.js";
import { unitLabel } from "../domain/units.js";
import { businessDay, parseDateOnly } from "../domain/calendar.js";
import { DEFAULT_VALIDITY_MODE, parseValidityMode, quoteValidityDay, resolveValidity, type QuoteValidityInput } from "../domain/validity.js";
import { normalizeDocumentCurrency, type DocumentCurrency } from "../domain/currency.js";
import { safeLogoDataUri } from "../domain/pdfAssets.js";
import { PdfPreviewCache } from "./pdfPreviewCache.js";
import { DRAFT_NUMBER_LABEL } from "../utils/documentNumbers.js";

// Numéro factice qui alimente la QR-facture d'un aperçu ou d'un brouillon,
// tant que la facture n'a pas reçu son numéro.
const PREVIEW_INVOICE_NUMBER = "F-0000-0000";

export type DocType = "devis" | "facture";

export class PdfDocumentNotFoundError extends Error {
  constructor(public readonly docType: DocType) {
    super(`${docType} introuvable`);
  }
}

export class PdfServiceError extends Error {
  constructor(message: string, public readonly status?: number, options?: ErrorOptions) {
    super(message, options);
  }
}

// Le service PDF fonctionne mais refuse une donnée du document (422,
// `payment_section_rejected`) : réessayer ne sert à rien, il faut corriger
// la fiche du client ou les réglages. À ne pas présenter comme une panne.
export class PdfDataRejectedError extends PdfServiceError {
  constructor(public readonly detail: string) {
    super(`Service PDF : données refusées (${detail})`, 422);
  }
}

export const PDF_DATA_REJECTED_MESSAGE =
  "La QR-facture refuse une donnée de ce document (nom, adresse ou compte bancaire). Vérifie la fiche du client et tes réglages : réessayer sans corriger ne changera rien.";

// Réponse HTTP d'un échec de rendu : donnée refusée (422, à corriger) ou
// service indisponible (502, à réessayer), jamais l'un pour l'autre.
export function pdfFailureResponse(error: PdfServiceError, outageMessage: string) {
  return error instanceof PdfDataRejectedError
    ? { statusCode: 422, body: { error: PDF_DATA_REJECTED_MESSAGE, code: "PDF_DATA_REJECTED" } }
    : { statusCode: 502, body: { error: outageMessage } };
}

export type GeneratedPdf = {
  buffer: Buffer;
  filename: string;
};

const previewCache = new PdfPreviewCache(
  config.pdfPreviewCacheMaxEntries,
  config.pdfPreviewCacheMaxBytes,
  config.pdfPreviewCacheTtlMs,
);

type RawLine = { label: string; description?: string | null; quantityMilli: number; unitPriceCts: number; unit?: string | null };

// Ligne telle qu'envoyée par l'éditeur pour l'aperçu : unités flottantes
// (format API), contrairement à RawLine qui est le format base (entiers).
export type PreviewLine = {
  label: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  unit?: string | null;
  vatRateCode?: string | null;
};

export type PdfPreviewInput = {
  currency?: string | null;
  number?: string | null;
  date?: string | null;
  payment?: string | null;
  legal?: string | null;
  clientReference?: string | null;
  subtitle?: string | null;
  showSubtitle?: boolean;
  validityMode?: string | null;
  validityDate?: string | null;
  amount?: number;
  due?: string | null;
  dueDate?: string | null;
  sourceQuote?: string | null;
  theme?: string;
  client?: ClientInput;
  lines?: PreviewLine[];
  settings?: {
    vatMention?: string | null;
    showVatMention?: boolean;
    approvalMention?: string | null;
    showApprovalMention?: boolean;
    showEmail?: boolean;
    showPhone?: boolean;
    showAddress?: boolean;
    showSiret?: boolean;
    showVatNumber?: boolean;
    showLogo?: boolean;
    logoImage?: string | null;
    showFooter?: boolean;
    footerText?: string | null;
    showDocumentTitle?: boolean;
    showIbanOnQuotes?: boolean;
    showIbanOnInvoices?: boolean;
    showBicOnQuotes?: boolean;
    showBicOnInvoices?: boolean;
    primaryColor?: string | null;
    showDecorations?: boolean;
    showColumnNumber?: boolean;
    showCompanyInfo?: boolean;
    showClientInfo?: boolean;
    showPaymentTerms?: boolean;
    termsAndConditions?: string | null;
    mediatorMention?: string | null;
  };
};

type ClientInput = {
  name?: string | null;
  contact?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  postalCode?: string | null;
  city?: string | null;
  country?: string | null;
  siret?: string | null;
  vatNumber?: string | null;
};

const lineInclude = { orderBy: { id: "asc" as const } };

const userSelect = {
  name: true, company: true, email: true, phone: true,
  address: true, postalCode: true, city: true, country: true,
  siret: true, vatNumber: true, paymentTerms: true,
  iban: true, qrIban: true, bic: true, bankName: true,
  countryCode: true, defaultCurrency: true, vatRegime: true,
} as const;

const ACTIVE_PDF_THEME = "default";
export const PDF_CONTRACT_VERSION = 2;

// Chaîne de repli unique pour la devise d'un rendu PDF : devise du document
// (ou du brouillon d'aperçu), sinon devise des réglages du compte, sinon
// devise du Country Pack. Identique à celle appliquée à la création d'un
// document (routes devis/factures) : un aperçu non enregistré affiche donc la
// devise que le document aura réellement à l'enregistrement.
export function resolveDocumentCurrency(
  documentCurrency: string | null | undefined,
  emitterDefaultCurrency: string | null | undefined,
  packCurrency: string,
): DocumentCurrency {
  return normalizeDocumentCurrency(
    documentCurrency,
    normalizeDocumentCurrency(emitterDefaultCurrency, packCurrency),
  );
}

function normalizePdfTheme(_theme?: string | null) {
  return ACTIVE_PDF_THEME;
}

// Lignes d'aperçu : déjà en unités, simple assainissement numérique.
// L'unité est envoyée au PDF sous son LIBELLÉ (le microservice n'affiche que
// du texte) ; le code métier reste la source de vérité côté app/DB.
//
// `amount` : montant de la ligne, calculé ici en entiers avec l'arrondi
// commercial du domaine (`lineTotalCents`). Le PDF l'imprime tel quel au lieu
// de refaire la multiplication en nombres à virgule : la colonne « Montant »
// et le total ne peuvent plus différer d'un centime (audit de décembre 2026,
// PDF-03). L'aperçu passe par les mêmes entiers que l'enregistrement.
export function serializePreviewLines(lines: PreviewLine[]) {
  return lines.map((l) => {
    const quantity = Number(l.quantity) || 0;
    const unitPrice = Number(l.unitPrice) || 0;
    return {
      label: l.label,
      description: l.description ?? null,
      quantity,
      unitPrice,
      amount: fromCents(lineTotalCents(toMilli(quantity), toCents(unitPrice))),
      unit: unitLabel(l.unit),
    };
  });
}

export function serializeLines(lines: RawLine[]) {
  return lines.map((l) => ({
    label: l.label,
    description: l.description ?? null,
    quantity: fromMilli(l.quantityMilli),
    unitPrice: fromCents(l.unitPriceCts),
    amount: fromCents(lineTotalCents(l.quantityMilli, l.unitPriceCts)),
    unit: unitLabel(l.unit),
  }));
}

function ratePpmLabel(ratePpm: number) {
  return `TVA ${(ratePpm / 10000).toString().replace(".", ",")} %`;
}

// Bloc TVA du payload : mention pilotée par le régime (fini le string-matching
// « 293 B » côté template) + ventilation HT/TVA/TTC par taux.
function buildVatBlock(pack: CountryPack, regime: string, lines: VatLine[]) {
  const totals = computeVatTotals(lines);
  return {
    regime,
    exempt: totals.vatCts === 0,
    mention: pack.vatExemptionMention(regime),
    totals: {
      net: fromCents(totals.netCts),
      vat: fromCents(totals.vatCts),
      total: fromCents(totals.totalCts),
      byRate: totals.byRate.map((r) => ({
        label: ratePpmLabel(r.ratePpm),
        base: fromCents(r.baseCts),
        amount: fromCents(r.vatCts),
      })),
    },
  };
}

function pdfTimeoutMs() {
  return Number.isFinite(config.pdfServiceTimeoutMs) && config.pdfServiceTimeoutMs > 0
    ? config.pdfServiceTimeoutMs
    : 15000;
}

/** Appelle le microservice WeasyPrint et renvoie les octets du PDF. */
// Only replay the stateless render, never the surrounding issuance command.
export async function renderPayload(payload: Record<string, unknown>): Promise<Buffer> {
  const body = JSON.stringify(payload);
  const budget = pdfTimeoutMs();
  const deadline = performance.now() + budget;
  const backup = config.pdfBackupUrl;
  const targets = [config.pdfServiceUrl, backup || config.pdfServiceUrl];
  for (const [index, url] of targets.entries()) {
    const started = performance.now();
    const remaining = deadline - started;
    if (remaining <= 0) break;
    const timeoutMs = remaining;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    let outcome: "success" | "timeout" | "error" = "error";
    try {
      const response = await fetch(`${url}/render`, {
        method: "POST", headers: { "content-type": "application/json" },
        body, signal: controller.signal, redirect: "error",
      });
      if (response.status === 422) {
        // 422 « payment_section_rejected » : la norme QR refuse une donnée.
        // Tout autre 422 est une erreur de contrat entre les deux services.
        const rejection = await response.json().catch(() => null) as { error?: unknown; detail?: unknown } | null;
        if (rejection?.error === "payment_section_rejected") {
          throw new PdfDataRejectedError(String(rejection.detail ?? "").slice(0, 300));
        }
        throw new PdfServiceError("Service PDF a renvoyé 422", 422);
      }
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw new PdfServiceError(`Service PDF a renvoyé ${response.status}`, response.status);
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.toString("ascii", 0, 5) !== "%PDF-") throw new PdfServiceError("Réponse PDF invalide");
      outcome = "success";
      return buffer;
    } catch (error) {
      if (controller.signal.aborted) outcome = "timeout";
      if (error instanceof PdfServiceError && error.status && ![502, 503, 504].includes(error.status)) throw error;
      if (!index && outcome !== "timeout") continue;
      if (outcome === "timeout") break;
      if (error instanceof PdfServiceError) throw error;
      throw new PdfServiceError("Service PDF injoignable", undefined, { cause: error });
    } finally {
      clearTimeout(timeout);
      recordPdfAttempt(index ? (backup ? "backup" : "retry") : "primary", outcome, performance.now() - started);
    }
  }
  throw new PdfServiceError(`Service PDF expiré après ${budget} ms`);
}

async function loadEmitterAndSettings(prisma: PrismaClient, userId: string) {
  return Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: userSelect }),
    prisma.documentSettings.findUnique({ where: { userId } }),
  ]);
}

type Emitter = Awaited<ReturnType<typeof loadEmitterAndSettings>>[0];
type Settings = Awaited<ReturnType<typeof loadEmitterAndSettings>>[1];

export function buildPayload(args: {
  docType: DocType;
  currency: DocumentCurrency;
  theme: string;
  document: Record<string, unknown>;
  client: ClientInput;
  emitter: Emitter;
  settings: {
    vatMention?: string | null;
    showVatMention?: boolean;
    approvalMention?: string | null;
    showApprovalMention?: boolean;
    showEmail?: boolean;
    showPhone?: boolean;
    showAddress?: boolean;
    showSiret?: boolean;
    showVatNumber?: boolean;
  };
  paymentTerms?: string | null;
  paymentSection?: PaymentSectionSpec | null;
  vat?: ReturnType<typeof buildVatBlock> | null;
  logo?: string | null;
  footer?: string | null;
  bank?: { name: string | null; iban: string | null; bic: string | null } | null;
  style?: Record<string, any> | null;
  mentions?: Record<string, any> | null;
}) {
  const emitterCountry = (args.emitter as any)?.countryCode ?? "CH";
  // Mention du pays et du régime de l'émetteur ; jamais de mention
  // d'exonération sous une TVA facturée (voir countries/index.ts).
  const vatMention = documentVatMention(args.vat, args.settings.vatMention);
  return {
    contractVersion: PDF_CONTRACT_VERSION,
    docType: args.docType,
    currency: args.currency,
    paymentSection: args.paymentSection ?? null,
    vat: args.vat ?? null,
    theme: normalizePdfTheme(args.theme),
    logo: args.logo ?? null,
    footer: args.footer ?? null,
    bank: args.bank ?? null,
    style: args.style ?? null,
    // Mentions de bas de page : celle du document (saisie dans l'éditeur,
    // motif d'un avoir), puis les conditions générales et la médiation.
    mentions: { ...(args.mentions ?? {}), legal: documentLegalMention(args.document.legal, vatMention) },
    document: args.document,
    client: {
      name: args.client.name ?? "",
      contact: args.client.contact ?? null,
      email: args.client.email ?? null,
      phone: args.client.phone ?? null,
      address: args.client.address ?? null,
      postalCode: args.client.postalCode ?? null,
      city: args.client.city ?? null,
      // La fiche enregistre un code (« BE ») : le document imprime le nom.
      country: countryName(args.client.country) || null,
      siret: args.client.siret ?? null,
      vatNumber: args.client.vatNumber ?? null,
      // Libellé de l'identifiant selon le pays du client (« N° IDE », « N° SIRET »).
      idLabel: documentIdLabelFor(args.client.country),
    },
    emitter: {
      ...Object.fromEntries(Object.keys(userSelect).map((key) => [key, args.emitter?.[key as keyof NonNullable<Emitter>]])),
      // Comme pour le client : le document imprime le nom du pays, pas son code.
      country: countryName((args.emitter as any)?.country) || null,
      idLabel: packFor(emitterCountry).documentIdLabel,
    },
    settings: {
      vatMention,
      showVatMention: args.settings.showVatMention,
      approvalMention: args.settings.approvalMention,
      showApprovalMention: args.settings.showApprovalMention,
      // Interrupteurs « Coordonnées émetteur » (Réglages > Documents PDF).
      // Par défaut visible si non renseigné (compatibilité ascendante).
      showEmail: args.settings.showEmail ?? true,
      showPhone: args.settings.showPhone ?? true,
      showAddress: args.settings.showAddress ?? true,
      showSiret: args.settings.showSiret ?? true,
      showVatNumber: args.settings.showVatNumber ?? true,
      paymentTerms: args.paymentTerms ?? null,
      // Libellés du bloc « Conditions de paiement » : ceux du pays de
      // l'émetteur, jamais un texte figé dans le service PDF.
      paymentLabels: paymentLabelsFor(emitterCountry),
    },
  };
}

// Options documentaires communes au template unique (logo, pied de page, RIB,
// couleur, sections visibles). `s` = réglages effectifs (compte + document).
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function buildDocExtras(docType: DocType, s: Record<string, any>, emitter: any) {
  const isFacture = docType === "facture";
  const logo = (s.showLogo ?? true) ? safeLogoDataUri(s.logoImage) : null;
  const footer = (s.showFooter ?? true) ? (s.footerText ?? null) : null;
  const showIban = (s.showIban ?? true) && (isFacture ? (s.showIbanOnInvoices ?? true) : (s.showIbanOnQuotes ?? false));
  const showBic = (s.showBic ?? true) && (isFacture ? (s.showBicOnInvoices ?? true) : (s.showBicOnQuotes ?? false));
  const iban = showIban && emitter?.iban ? String(emitter.iban) : null;
  const bic = showBic && emitter?.bic ? String(emitter.bic) : null;
  const bank = iban || bic ? { name: (emitter?.bankName as string) ?? null, iban, bic } : null;

  // Personnalisation visuelle : couleur de marque, décorations, colonnes.
  const style = {
    brand: typeof s.primaryColor === "string" && HEX_COLOR.test(s.primaryColor) ? s.primaryColor : null,
    decorations: s.showDecorations ?? true,
    showDocumentTitle: s.showDocumentTitle ?? true,
    showColumnNumber: s.showColumnNumber ?? true,
    showCompanyInfo: s.showCompanyInfo ?? true,
    showClientInfo: s.showClientInfo ?? true,
    showPaymentTerms: s.showPaymentTerms ?? true,
  };
  // Mentions optionnelles en pied de document.
  const mentions = {
    terms: (s.termsAndConditions || "").toString().trim() || null,
    mediator: (s.mediatorMention || "").toString().trim() || null,
  };
  return { logo, footer, bank, style, mentions };
}

// Jour ISO d'une date de document. Le PDF reçoit toutes ses dates dans cette
// écriture et les imprime donc dans un seul format, quel que soit le chemin
// qui a écrit la date en base (audit de décembre 2026, MET-11). Un texte que
// l'on ne sait pas lire est transmis tel quel, comme avant.
function documentDay(date: string | null | undefined, fallback?: Date | null): string | null {
  return parseDateOnly(date) ?? (date?.trim() ? date : fallback ? businessDay(fallback) : null);
}

// Validité imprimée sur un devis : le jour calculé par validity.ts, le même
// que la page publique et les listes. « À réception » reste un libellé.
function pdfValidity(quote: QuoteValidityInput) {
  if (parseValidityMode(quote.validityMode) === "RECEPTION") return { validityDays: 0, validityMonths: null, validityDate: null };
  const day = quoteValidityDay(quote);
  if (day) return { validityDays: null, validityMonths: null, validityDate: day };
  return resolveValidity(parseValidityMode(quote.validityMode), quote.validityDate ?? null);
}

/**
 * Récupère un devis/facture enregistré, le sérialise au format attendu par le
 * microservice Python (build_context) et renvoie les octets du PDF WeasyPrint.
 */
export async function generateDocumentPdf(
  prisma: PrismaClient,
  opts: { userId: string; docType: DocType; docId: string; theme?: string; issuanceSource?: IssuanceSource },
): Promise<GeneratedPdf> {
  const { userId, docType, docId } = opts;
  const [user, settings] = opts.issuanceSource
    ? [opts.issuanceSource.user, opts.issuanceSource.settings]
    : await loadEmitterAndSettings(prisma, userId);

  let document: Record<string, unknown>;
  let client: ClientInput;
  let docPdfSettings: Record<string, any> = {};
  let loadedFacture: { number: string | null; kind: string; amountCts: number; client: any } | null = null;
  let documentCurrency: DocumentCurrency;
  let rawVatLines: VatLine[] = [];

  if (docType === "devis") {
    const devis = await prisma.devis.findFirst({
      where: { id: docId, userId },
      include: { client: true, lines: lineInclude },
    });
    if (!devis) throw new PdfDocumentNotFoundError(docType);
    client = devis.client;
    documentCurrency = resolveDocumentCurrency(devis.currency, (user as any)?.defaultCurrency, packFor((user as any)?.countryCode ?? "CH").currency);
    docPdfSettings = (devis.pdfSettings as Record<string, any>) ?? {};
    const validity = pdfValidity(devis);
    document = {
      number: devis.number,
      date: documentDay(devis.date, devis.issueDate ?? devis.createdAt),
      amount: fromCents(devis.amountCts),
      payment: devis.payment,
      legal: devis.legal,
      clientReference: devis.clientReference,
      subtitle: devis.subtitle,
      showSubtitle: devis.showSubtitle,
      validityDays: validity.validityDays,
      validityMonths: validity.validityMonths,
      validityDate: validity.validityDate,
      lines: serializeLines(devis.lines),
    };
    rawVatLines = devis.lines;
  } else {
    const facture = opts.issuanceSource?.facture ?? await prisma.facture.findFirst({
      where: { id: docId, userId },
      include: { client: true, lines: lineInclude, devis: { select: { number: true } } },
    });
    if (!facture) throw new PdfDocumentNotFoundError(docType);
    loadedFacture = facture;
    client = facture.client;
    documentCurrency = resolveDocumentCurrency(facture.currency, (user as any)?.defaultCurrency, packFor((user as any)?.countryCode ?? "CH").currency);
    docPdfSettings = (facture.pdfSettings as Record<string, any>) ?? {};
    document = {
      // Un brouillon n'a pas encore de numéro (attribué à l'émission) : son
      // PDF de travail le dit à cet endroit.
      number: facture.number ?? DRAFT_NUMBER_LABEL,
      kind: facture.kind,
      date: documentDay(facture.date, facture.issueDate ?? facture.createdAt),
      amount: fromCents(facture.amountCts),
      payment: facture.payment,
      legal: facture.legal,
      subtitle: facture.subtitle,
      showSubtitle: facture.showSubtitle,
      due: facture.due,
      // « À réception » s'imprime en toutes lettres : sa date technique
      // (le jour de la facture) ne sert qu'au suivi des retards.
      dueDate: facture.dueDate && facture.dueMode !== "RECEPTION" ? businessDay(new Date(facture.dueDate)) : null,
      sourceQuote: facture.devis?.number ?? null,
      lines: serializeLines(facture.lines),
    };
    rawVatLines = facture.lines;
  }

  // Section paiement du pays (QR-facture suisse) : factures uniquement,
  // jamais les avoirs. Le Country Pack décide ; null = pas de section.
  const paymentSection = loadedFacture && loadedFacture.kind !== "CREDIT_NOTE" && user
    ? packFor((user as any).countryCode ?? "CH").paymentSection({
        emitter: user as any,
        client: loadedFacture.client,
        document: { number: loadedFacture.number || PREVIEW_INVOICE_NUMBER, amountCts: loadedFacture.amountCts, currency: documentCurrency },
      })
    : null;

  const vat = user
    ? buildVatBlock(packFor((user as any).countryCode ?? "CH"), (user as any).vatRegime ?? "FRANCHISE", rawVatLines)
    : null;

  const effectiveSettings = { ...(settings ?? {}), ...docPdfSettings };
  const extras = buildDocExtras(docType, effectiveSettings, user);

  const payload = buildPayload({
    docType,
    currency: documentCurrency,
    theme: opts.theme || docPdfSettings.pdfTheme || settings?.pdfTheme || ACTIVE_PDF_THEME,
    document,
    client,
    emitter: user,
    settings: effectiveSettings,
    paymentTerms: user?.paymentTerms ?? null,
    paymentSection,
    vat,
    logo: extras.logo,
    footer: extras.footer,
    bank: extras.bank,
    style: extras.style,
    mentions: extras.mentions,
  });

  const buffer = await renderPayload(payload);
  // Le numéro réel : le PDF de travail d'une facture en brouillon imprime
  // « Brouillon » à sa place, le fichier s'appelle « Facture brouillon.pdf ».
  const filename = documentPdfFilename({
    docType,
    kind: loadedFacture?.kind,
    number: loadedFacture ? loadedFacture.number : (document.number as string | null),
  });
  return { buffer, filename };
}

/**
 * Rend un PDF d'aperçu à partir de l'état courant de l'éditeur (non enregistré).
 * Mêmes émetteur/réglages que le document final, mais document/client/lignes
 * proviennent du corps de la requête. N'écrit rien en base.
 */
export async function generateDocumentPdfPreview(
  prisma: PrismaClient,
  opts: { userId: string; docType: DocType; input: PdfPreviewInput },
): Promise<GeneratedPdf> {
  const { userId, docType, input } = opts;
  const [user, settings] = await loadEmitterAndSettings(prisma, userId);
  const previewPack = packFor(((user as any)?.countryCode as string) ?? "CH");
  const documentCurrency = resolveDocumentCurrency(input.currency, (user as any)?.defaultCurrency, previewPack.currency);

  const document: Record<string, unknown> = {
    number: input.number?.trim() || (docType === "facture" ? DRAFT_NUMBER_LABEL : ""),
    date: documentDay(input.date, new Date()),
    amount: input.amount ?? 0,
    payment: input.payment ?? null,
    legal: input.legal ?? null,
    subtitle: input.subtitle ?? null,
    showSubtitle: input.showSubtitle ?? true,
    ...(docType === "devis" ? { clientReference: input.clientReference ?? null } : {}),
    lines: serializePreviewLines(input.lines ?? []),
  };
  if (docType === "facture") {
    document.due = input.due ?? null;
    document.dueDate = parseDateOnly(input.dueDate) ?? input.dueDate ?? null;
    document.sourceQuote = input.sourceQuote ?? null;
  } else {
    const validity = pdfValidity({ date: input.date, validityMode: input.validityMode ?? DEFAULT_VALIDITY_MODE, validityDate: input.validityDate });
    document.validityDays = validity.validityDays;
    document.validityMonths = validity.validityMonths;
    document.validityDate = validity.validityDate;
  }

  // Aperçu : taux résolus comme à l'enregistrement, totaux identiques.
  const previewRegime = ((user as any)?.vatRegime as string) ?? "FRANCHISE";
  const previewVatLines = await assignVatRates(
    prisma,
    previewPack,
    previewRegime,
    (input.lines ?? []).map((l) => ({
      quantityMilli: toMilli(Number(l.quantity) || 0),
      unitPriceCts: toCents(Number(l.unitPrice) || 0),
      vatRateCode: l.vatRateCode ?? null,
    })),
  );
  const previewVat = user ? buildVatBlock(previewPack, previewRegime, previewVatLines) : null;

  // Aperçu : la QR-facture apparaît dès l'éditeur (« ce que verra le client »).
  const previewAmountCts = Math.round((input.amount ?? 0) * 100);
  const previewPaymentSection = docType === "facture" && user
    ? packFor((user as any).countryCode ?? "CH").paymentSection({
        emitter: user as any,
        client: (input.client as any) ?? null,
        document: { number: input.number || PREVIEW_INVOICE_NUMBER, amountCts: previewAmountCts, currency: documentCurrency },
      })
    : null;

  // Réglages enregistrés, surchargés par les éventuels overrides par-document.
  const effectiveSettings = { ...(settings ?? {}), ...(input.settings ?? {}) };
  const mergedSettings = {
    vatMention: effectiveSettings.vatMention,
    showVatMention: effectiveSettings.showVatMention,
    approvalMention: effectiveSettings.approvalMention,
    showApprovalMention: effectiveSettings.showApprovalMention,
    showEmail: effectiveSettings.showEmail,
    showPhone: effectiveSettings.showPhone,
    showAddress: effectiveSettings.showAddress,
    showSiret: effectiveSettings.showSiret,
    showVatNumber: effectiveSettings.showVatNumber,
  };

  const extras = buildDocExtras(docType, effectiveSettings, user);

  const payload = buildPayload({
    docType,
    currency: documentCurrency,
    theme: input.theme || settings?.pdfTheme || ACTIVE_PDF_THEME,
    document,
    client: input.client ?? {},
    emitter: user,
    settings: mergedSettings,
    paymentTerms: user?.paymentTerms ?? null,
    paymentSection: previewPaymentSection,
    vat: previewVat,
    logo: extras.logo,
    footer: extras.footer,
    bank: extras.bank,
    style: extras.style,
    mentions: extras.mentions,
  });

  const cacheKey = createHash("sha256")
    .update(userId)
    .update("\0")
    .update(JSON.stringify(payload))
    .digest("hex");
  const cached = previewCache.get(cacheKey);
  const filename = documentPdfFilename({ docType, number: input.number });
  if (cached) return { buffer: cached, filename };

  const buffer = await renderPayload(payload);
  previewCache.set(cacheKey, buffer);
  return { buffer, filename };
}

