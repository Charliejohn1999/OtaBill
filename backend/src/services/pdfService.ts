import type { PrismaClient } from "@prisma/client";
import { config } from "../config.js";
import { fromCents, fromMilli } from "../domain/money.js";
import { packFor } from "../countries/index.js";
import type { CountryPack, PaymentSectionSpec } from "../countries/types.js";
import { toCents, toMilli } from "../domain/money.js";
import { assignVatRates, computeVatTotals, type VatLine } from "../domain/vat.js";
import { moneyToNumber } from "../utils/serialization.js";

export type DocType = "devis" | "facture";

export class PdfDocumentNotFoundError extends Error {
  constructor(public readonly docType: DocType) {
    super(`${docType} introuvable`);
  }
}

export class PdfServiceError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
  }
}

export type GeneratedPdf = {
  buffer: Buffer;
  filename: string;
};

type RawLine = { label: string; description?: string | null; quantityMilli: number; unitPriceCts: number };

// Ligne telle qu'envoyée par l'éditeur pour l'aperçu : unités flottantes
// (format API), contrairement à RawLine qui est le format base (entiers).
export type PreviewLine = { label: string; description?: string | null; quantity: number; unitPrice: number };

export type PdfPreviewInput = {
  number?: string | null;
  date?: string | null;
  payment?: string | null;
  legal?: string | null;
  subtitle?: string | null;
  showSubtitle?: boolean;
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
  iban: true, qrIban: true, countryCode: true, defaultCurrency: true, vatRegime: true,
} as const;

// Lignes d'aperçu : déjà en unités, simple assainissement numérique.
export function serializePreviewLines(lines: PreviewLine[]) {
  return lines.map((l) => ({
    label: l.label,
    description: l.description ?? null,
    quantity: Number(l.quantity) || 0,
    unitPrice: Number(l.unitPrice) || 0,
  }));
}

function serializeLines(lines: RawLine[]) {
  return lines.map((l) => ({
    label: l.label,
    description: l.description ?? null,
    quantity: fromMilli(l.quantityMilli),
    unitPrice: fromCents(l.unitPriceCts),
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
async function renderPayload(payload: Record<string, unknown>): Promise<Buffer> {
  const timeoutMs = pdfTimeoutMs();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${config.pdfServiceUrl}/render`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") {
      throw new PdfServiceError(`Service PDF expiré après ${timeoutMs} ms`);
    }
    throw new PdfServiceError(`Service PDF injoignable: ${(error as Error).message}`);
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new PdfServiceError(`Service PDF a renvoyé ${response.status}: ${detail}`, response.status);
  }

  return Buffer.from(await response.arrayBuffer());
}

async function loadEmitterAndSettings(prisma: PrismaClient, userId: string) {
  return Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: userSelect }),
    prisma.documentSettings.findUnique({ where: { userId } }),
  ]);
}

type Emitter = Awaited<ReturnType<typeof loadEmitterAndSettings>>[0];
type Settings = Awaited<ReturnType<typeof loadEmitterAndSettings>>[1];

function buildPayload(args: {
  docType: DocType;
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
}) {
  return {
    docType: args.docType,
    paymentSection: args.paymentSection ?? null,
    vat: args.vat ?? null,
    theme: args.theme,
    document: args.document,
    client: {
      name: args.client.name ?? "",
      contact: args.client.contact ?? null,
      email: args.client.email ?? null,
      phone: args.client.phone ?? null,
      address: args.client.address ?? null,
      postalCode: args.client.postalCode ?? null,
      city: args.client.city ?? null,
      country: args.client.country ?? null,
      siret: args.client.siret ?? null,
      vatNumber: args.client.vatNumber ?? null,
    },
    emitter: args.emitter ?? {},
    settings: {
      vatMention: args.settings.vatMention,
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
    },
  };
}

/**
 * Récupère un devis/facture enregistré, le sérialise au format attendu par le
 * microservice Python (build_context) et renvoie les octets du PDF WeasyPrint.
 */
export async function generateDocumentPdf(
  prisma: PrismaClient,
  opts: { userId: string; docType: DocType; docId: string; theme?: string },
): Promise<GeneratedPdf> {
  const { userId, docType, docId } = opts;
  const [user, settings] = await loadEmitterAndSettings(prisma, userId);

  let document: Record<string, unknown>;
  let client: ClientInput;
  let loadedFacture: { number: string; kind: string; amountCts: number; client: any } | null = null;
  let rawVatLines: VatLine[] = [];

  if (docType === "devis") {
    const devis = await prisma.devis.findFirst({
      where: { id: docId, userId },
      include: { client: true, lines: lineInclude },
    });
    if (!devis) throw new PdfDocumentNotFoundError(docType);
    client = devis.client;
    document = {
      number: devis.number,
      date: devis.date,
      amount: fromCents(devis.amountCts),
      payment: devis.payment,
      legal: devis.legal,
      subtitle: devis.subtitle,
      showSubtitle: devis.showSubtitle,
      lines: serializeLines(devis.lines),
    };
    rawVatLines = devis.lines;
  } else {
    const facture = await prisma.facture.findFirst({
      where: { id: docId, userId },
      include: { client: true, lines: lineInclude, devis: { select: { number: true } } },
    });
    if (!facture) throw new PdfDocumentNotFoundError(docType);
    loadedFacture = facture;
    client = facture.client;
    document = {
      number: facture.number,
      kind: facture.kind,
      date: facture.date,
      amount: fromCents(facture.amountCts),
      payment: facture.payment,
      legal: facture.legal,
      subtitle: facture.subtitle,
      showSubtitle: facture.showSubtitle,
      due: facture.due,
      dueDate: facture.dueDate ? facture.dueDate.toISOString() : null,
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
        document: { number: loadedFacture.number, amountCts: loadedFacture.amountCts },
      })
    : null;

  const vat = user
    ? buildVatBlock(packFor((user as any).countryCode ?? "CH"), (user as any).vatRegime ?? "FRANCHISE", rawVatLines)
    : null;

  const payload = buildPayload({
    docType,
    theme: opts.theme || settings?.pdfTheme || "default",
    document,
    client,
    emitter: user,
    settings: settings ?? {},
    paymentTerms: user?.paymentTerms ?? null,
    paymentSection,
    vat,
  });

  const buffer = await renderPayload(payload);
  return { buffer, filename: `${document.number ?? docType}.pdf` };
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

  const document: Record<string, unknown> = {
    number: input.number ?? "",
    date: input.date ?? null,
    amount: input.amount ?? 0,
    payment: input.payment ?? null,
    legal: input.legal ?? null,
    subtitle: input.subtitle ?? null,
    showSubtitle: input.showSubtitle ?? false,
    lines: serializePreviewLines(input.lines ?? []),
  };
  if (docType === "facture") {
    document.due = input.due ?? null;
    document.dueDate = input.dueDate ?? null;
    document.sourceQuote = input.sourceQuote ?? null;
  }

  // Aperçu : taux résolus comme à l'enregistrement, totaux identiques.
  const previewPack = packFor(((user as any)?.countryCode as string) ?? "CH");
  const previewRegime = ((user as any)?.vatRegime as string) ?? "FRANCHISE";
  const previewVatLines = await assignVatRates(
    prisma,
    previewPack,
    previewRegime,
    (input.lines ?? []).map((l) => ({
      quantityMilli: toMilli(Number(l.quantity) || 0),
      unitPriceCts: toCents(Number(l.unitPrice) || 0),
      vatRateCode: (l as any).vatRateCode ?? null,
    })),
  );
  const previewVat = user ? buildVatBlock(previewPack, previewRegime, previewVatLines) : null;

  // Aperçu : la QR-facture apparaît dès l'éditeur (« ce que verra le client »).
  const previewAmountCts = Math.round((input.amount ?? 0) * 100);
  const previewPaymentSection = docType === "facture" && user
    ? packFor((user as any).countryCode ?? "CH").paymentSection({
        emitter: user as any,
        client: (input.client as any) ?? null,
        document: { number: input.number || "F-0000-0000", amountCts: previewAmountCts },
      })
    : null;

  // Réglages enregistrés, surchargés par les éventuels overrides par-document.
  const mergedSettings = {
    vatMention: input.settings?.vatMention ?? settings?.vatMention,
    showVatMention: input.settings?.showVatMention ?? settings?.showVatMention,
    approvalMention: input.settings?.approvalMention ?? settings?.approvalMention,
    showApprovalMention: input.settings?.showApprovalMention ?? settings?.showApprovalMention,
    showEmail: input.settings?.showEmail ?? settings?.showEmail,
    showPhone: input.settings?.showPhone ?? settings?.showPhone,
    showAddress: input.settings?.showAddress ?? settings?.showAddress,
    showSiret: input.settings?.showSiret ?? settings?.showSiret,
    showVatNumber: input.settings?.showVatNumber ?? settings?.showVatNumber,
  };

  const payload = buildPayload({
    docType,
    theme: input.theme || settings?.pdfTheme || "default",
    document,
    client: input.client ?? {},
    emitter: user,
    settings: mergedSettings,
    paymentTerms: user?.paymentTerms ?? null,
    paymentSection: previewPaymentSection,
    vat: previewVat,
  });

  const buffer = await renderPayload(payload);
  return { buffer, filename: `${input.number || docType}.pdf` };
}
