import { invoiceBalance, type BalanceInvoice } from "../domain/invoiceBalance.js";
import { fromCents, fromMilli } from "../domain/money.js";
import { statusLabel } from "../domain/status.js";
import { quoteValidityDay, type QuoteValidityInput } from "../domain/validity.js";
import { computeVatTotals } from "../domain/vat.js";
import { deliveryIssueOf, type DeliveryRelations } from "../domain/deliveryIssue.js";

// Frontière API : la base stocke des entiers (centimes, millièmes) et des
// enums de statut ; l'API expose des nombres en unités et des libellés
// français — le contrat consommé par le frontend ne change pas.

export function moneyToNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined) return null;
  return Number(value);
}

type RawLine = { quantityMilli: number; unitPriceCts: number; vatRatePpm?: number | null };

// Ventilation TVA d'un document, en unités, pour l'API et les éditeurs.
function vatSummary(lines: RawLine[] | undefined) {
  if (!lines?.length) return null;
  const totals = computeVatTotals(lines.map((l) => ({
    quantityMilli: l.quantityMilli,
    unitPriceCts: l.unitPriceCts,
    vatRatePpm: l.vatRatePpm ?? null,
  })));
  return {
    net: fromCents(totals.netCts),
    vat: fromCents(totals.vatCts),
    total: fromCents(totals.totalCts),
    byRate: totals.byRate.map((r) => ({ ratePpm: r.ratePpm, base: fromCents(r.baseCts), amount: fromCents(r.vatCts) })),
  };
}

export function serializeLine<T extends RawLine>(line: T) {
  const { quantityMilli, unitPriceCts, ...rest } = line;
  return {
    ...rest,
    quantity: fromMilli(quantityMilli),
    unitPrice: fromCents(unitPriceCts),
  };
}

export function serializeAttachment<T extends { size: number; createdAt: Date }>(att: T) {
  // On ne renvoie jamais le binaire (`data`) dans les listes : seulement les
  // métadonnées. Le téléchargement passe par la route dédiée.
  const { data: _data, ...meta } = att as T & { data?: unknown };
  return meta;
}

export function serializeDevis<T extends { amountCts: number; status: string; lines?: RawLine[]; attachments?: Array<{ size: number; createdAt: Date }> }>(devis: T) {
  // `emailMessages` et `events` ne servent qu'à déduire « non remis » : le
  // journal brut ne sort pas dans les listes.
  const { amountCts, emailMessages: _emails, events: _events, facture, ...rest } = devis as T & DeliveryRelations & {
    facture?: { id: string; number: string | null; status: string } | null;
  };
  const validity = devis as Partial<QuoteValidityInput>;
  return {
    ...rest,
    status: statusLabel("devis", devis.status),
    deliveryIssue: deliveryIssueOf("devis", devis as DeliveryRelations),
    // Facture née de ce devis (numéro absent tant qu'elle est en brouillon).
    invoice: facture ? { id: facture.id, number: facture.number, status: statusLabel("facture", facture.status) } : null,
    amount: fromCents(amountCts),
    totals: vatSummary(devis.lines),
    // Dernier jour de validité (AAAA-MM-JJ), calculé une seule fois côté
    // serveur : les listes n'ont plus à le recalculer à leur façon.
    validUntil: typeof validity.validityMode === "string" ? quoteValidityDay(validity as QuoteValidityInput) : null,
    lines: devis.lines?.map(serializeLine),
    attachments: devis.attachments?.map(serializeAttachment),
  };
}

type RawEmail = {
  id: string;
  docType: string;
  toEmail: string;
  cc?: string | null;
  fromHeader?: string | null;
  replyTo?: string | null;
  subject: string;
  status: string;
  provider?: string | null;
  providerId?: string | null;
  attempts?: number;
  error?: string | null;
  createdAt: Date;
  updatedAt?: Date;
};

// Historique d'envoi exposé à l'API : jamais le corps complet du message (déjà
// visible dans l'éditeur), seulement destinataire, sujet, statut et erreur.
export function serializeEmail<T extends RawEmail>(email: T) {
  return {
    id: email.id,
    docType: email.docType,
    toEmail: email.toEmail,
    cc: email.cc ?? null,
    fromHeader: email.fromHeader ?? null,
    replyTo: email.replyTo ?? null,
    subject: email.subject,
    status: email.status,
    provider: email.provider ?? null,
    providerId: email.providerId ?? null,
    attempts: email.attempts ?? 0,
    error: email.error ?? null,
    createdAt: email.createdAt,
    updatedAt: email.updatedAt ?? email.createdAt,
  };
}

export function serializeFacture<T extends BalanceInvoice & { lines?: RawLine[] }>(facture: T) {
  // Le snapshot d'émission est interne (lourd et redondant avec le PDF figé) :
  // il ne sort jamais dans l'API. Les jetons de réservation sont également
  // internes et ne révèlent pas l'état de verrouillage au client.
  const {
    amountCts,
    snapshot: _snapshot,
    issuanceToken: _issuanceToken,
    issuanceStartedAt: _issuanceStartedAt,
    paymentIdempotencyKey: _paymentIdempotencyKey,
    paymentPayloadHash: _paymentPayloadHash,
    creditRequestKey: _creditRequestKey,
    creditPayloadHash: _creditPayloadHash,
    emailMessages: _emails,
    events: _events,
    relatedFacture,
    ...rest
  } = facture as T & DeliveryRelations & {
    relatedFacture?: { number: string | null } | null;
    snapshot?: unknown;
    issuanceToken?: unknown;
    issuanceStartedAt?: unknown;
    paymentIdempotencyKey?: unknown;
    paymentPayloadHash?: unknown;
    creditRequestKey?: unknown;
    creditPayloadHash?: unknown;
  };
  return {
    ...rest,
    status: statusLabel("facture", facture.status),
    // Avoir : numéro de la facture qu'il corrige (e-mail d'envoi, MAIL-03).
    relatedFactureNumber: relatedFacture?.number ?? null,
    deliveryIssue: deliveryIssueOf("facture", facture as unknown as DeliveryRelations),
    outstandingAmount: fromCents(invoiceBalance(facture).outstandingCts),
    creditedAmount: fromCents(invoiceBalance(facture).creditedCts),
    receivedAmount: fromCents(invoiceBalance(facture).receivedCts),
    amount: fromCents(amountCts),
    totals: vatSummary(facture.lines),
    lines: facture.lines?.map(serializeLine),
  };
}

