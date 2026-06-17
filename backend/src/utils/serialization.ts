import { Prisma } from "@prisma/client";

export function moneyToNumber(value: Prisma.Decimal | number | string | null | undefined) {
  if (value === null || value === undefined) return null;
  return Number(value);
}

export function serializeLine<T extends { quantity: Prisma.Decimal; unitPrice: Prisma.Decimal }>(line: T) {
  return {
    ...line,
    quantity: moneyToNumber(line.quantity),
    unitPrice: moneyToNumber(line.unitPrice),
  };
}

export function serializeAttachment<T extends { size: number; createdAt: Date }>(att: T) {
  // On ne renvoie jamais le binaire (`data`) dans les listes : seulement les
  // métadonnées. Le téléchargement passe par la route dédiée.
  const { data: _data, ...meta } = att as T & { data?: unknown };
  return meta;
}

export function serializeDevis<T extends { amount: Prisma.Decimal; lines?: Array<{ quantity: Prisma.Decimal; unitPrice: Prisma.Decimal }>; attachments?: Array<{ size: number; createdAt: Date }> }>(devis: T) {
  return {
    ...devis,
    amount: moneyToNumber(devis.amount),
    lines: devis.lines?.map(serializeLine),
    attachments: devis.attachments?.map(serializeAttachment),
  };
}

export function serializeFacture<T extends { amount: Prisma.Decimal; lines?: Array<{ quantity: Prisma.Decimal; unitPrice: Prisma.Decimal }> }>(facture: T) {
  return {
    ...facture,
    amount: moneyToNumber(facture.amount),
    lines: facture.lines?.map(serializeLine),
  };
}
