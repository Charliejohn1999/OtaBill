import { fromCents, fromMilli } from "./money.js";
import { computeVatTotals } from "./vat.js";

// Payload de la page publique d'un document. N'expose que ce que le client doit
// voir : identité émettrice, lignes, totaux, conditions, statut d'acceptation.
// Jamais d'IDs internes de tenant, de tokens ni de coûts.

type RawLine = {
  label: string;
  description?: string | null;
  quantityMilli: number;
  unitPriceCts: number;
  unit?: string | null;
  vatRatePpm?: number | null;
};

export type DevisExpiryInput = {
  validityMode: string;
  validityDate?: Date | null;
  // Date métier d'émission (issueDate) ; jamais createdAt directement.
  anchorDate: Date;
};

function addDays(base: Date, days: number): Date {
  const d = new Date(base.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function addMonths(base: Date, months: number): Date {
  // Mois calendaire avec clamp de fin de mois (31 jan + 1 mois = 28/29 fév),
  // cohérent avec add_months du pdf-service.
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth() + months;
  const day = base.getUTCDate();
  const firstOfTarget = new Date(Date.UTC(year, month, 1, base.getUTCHours(), base.getUTCMinutes(), base.getUTCSeconds()));
  const daysInTarget = new Date(Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth() + 1, 0)).getUTCDate();
  firstOfTarget.setUTCDate(Math.min(day, daysInTarget));
  return firstOfTarget;
}

// Date d'expiration d'un devis, ancrée sur createdAt (date réelle, contrairement
// à la date affichée). null = pas d'expiration exploitable.
export function resolveDevisExpiry(input: DevisExpiryInput): Date | null {
  switch (input.validityMode) {
    case "CUSTOM":
      return input.validityDate ?? null;
    case "ONE_WEEK":
      return addDays(input.anchorDate, 7);
    case "ONE_MONTH":
      return addMonths(input.anchorDate, 1);
    case "RECEPTION":
      return addDays(input.anchorDate, 1); // À réception : validité courte.
    default:
      return addMonths(input.anchorDate, 1);
  }
}

export function isDevisExpired(input: DevisExpiryInput, now: Date = new Date()): boolean {
  const expiry = resolveDevisExpiry(input);
  return expiry !== null && now.getTime() > expiry.getTime();
}

type BuildInput = {
  docType: "devis" | "facture";
  doc: any;
  user: any;
  acceptedAt?: Date | null;
  signerName?: string | null;
};

function emitterIdentity(user: any) {
  return {
    company: (user?.company || user?.name || "").trim() || null,
    name: user?.name || null,
    address: user?.address || null,
    postalCode: user?.postalCode || null,
    city: user?.city || null,
    country: user?.country || null,
    email: user?.email || null,
    phone: user?.phone || null,
    vatNumber: user?.vatNumber || null,
    siret: user?.siret || null,
  };
}

export function buildPublicDocument(input: BuildInput) {
  const { doc, user, docType } = input;
  const lines: RawLine[] = doc.lines ?? [];
  const totals = computeVatTotals(
    lines.map((l) => ({ quantityMilli: l.quantityMilli, unitPriceCts: l.unitPriceCts, vatRatePpm: l.vatRatePpm ?? null })),
  );

  const isDevis = docType === "devis";
  const expiry = isDevis
    ? resolveDevisExpiry({ validityMode: doc.validityMode, validityDate: doc.validityDate, anchorDate: doc.issueDate ?? doc.createdAt ?? new Date() })
    : null;

  return {
    docType,
    number: doc.number,
    date: doc.date ?? null,
    subtitle: doc.showSubtitle ? doc.subtitle ?? null : null,
    payment: doc.payment ?? null,
    currency: doc.currency || user?.defaultCurrency || "CHF",
    emitter: emitterIdentity(user),
    clientName: doc.client?.name ?? null,
    validityDate: isDevis ? (expiry ? expiry.toISOString() : null) : null,
    dueDate: !isDevis && doc.dueDate ? new Date(doc.dueDate).toISOString() : null,
    due: !isDevis ? doc.due ?? null : null,
    lines: lines.map((l) => ({
      label: l.label,
      description: l.description ?? null,
      quantity: fromMilli(l.quantityMilli),
      unit: l.unit ?? null,
      unitPrice: fromCents(l.unitPriceCts),
      total: fromCents(Math.round((l.quantityMilli * l.unitPriceCts) / 1000)),
    })),
    totals: {
      net: fromCents(totals.netCts),
      vat: fromCents(totals.vatCts),
      total: fromCents(totals.totalCts),
      byRate: totals.byRate.map((r) => ({ ratePpm: r.ratePpm, base: fromCents(r.baseCts), amount: fromCents(r.vatCts) })),
    },
    accepted: input.acceptedAt ? { at: input.acceptedAt.toISOString(), signerName: input.signerName ?? null } : null,
  };
}
