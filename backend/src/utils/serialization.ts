import { fromCents, fromMilli } from "../domain/money.js";
import { statusLabel } from "../domain/status.js";

// Frontière API : la base stocke des entiers (centimes, millièmes) et des
// enums de statut ; l'API expose des nombres en unités et des libellés
// français — le contrat consommé par le frontend ne change pas.

export function moneyToNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined) return null;
  return Number(value);
}

type RawLine = { quantityMilli: number; unitPriceCts: number };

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
  const { amountCts, ...rest } = devis;
  return {
    ...rest,
    status: statusLabel("devis", devis.status),
    amount: fromCents(amountCts),
    lines: devis.lines?.map(serializeLine),
    attachments: devis.attachments?.map(serializeAttachment),
  };
}

export function serializeFacture<T extends { amountCts: number; status: string; lines?: RawLine[] }>(facture: T) {
  // Le snapshot d'émission est interne (lourd et redondant avec le PDF figé) :
  // il ne sort jamais dans l'API.
  const { amountCts, snapshot: _snapshot, ...rest } = facture as T & { snapshot?: unknown };
  return {
    ...rest,
    status: statusLabel("facture", facture.status),
    amount: fromCents(amountCts),
    lines: facture.lines?.map(serializeLine),
  };
}
