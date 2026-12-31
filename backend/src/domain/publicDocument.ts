import { fromCents, fromMilli } from "./money.js";
import { computeVatTotals } from "./vat.js";
import { parseDateOnly } from "./calendar.js";
import { quoteExpiry } from "./validity.js";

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
  const expiry = isDevis ? quoteExpiry(doc) : null;

  return {
    docType,
    number: doc.number,
    // Jour ISO quand la date est lisible : la page l'écrit comme l'échéance
    // et la validité, dans un seul format.
    date: parseDateOnly(doc.date) ?? doc.date ?? null,
    subtitle: doc.showSubtitle ? doc.subtitle ?? null : null,
    payment: doc.payment ?? null,
    currency: doc.currency || user?.defaultCurrency || "CHF",
    emitter: emitterIdentity(user),
    clientName: doc.client?.name ?? null,
    validityDate: isDevis ? (expiry ? expiry.toISOString() : null) : null,
    // « À réception » : la date technique d'échéance (le jour de la facture)
    // sert au suivi des retards, le client lit le libellé.
    dueDate: !isDevis && doc.dueDate && doc.dueMode !== "RECEPTION" ? new Date(doc.dueDate).toISOString() : null,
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
