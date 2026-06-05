import { Prisma } from "@prisma/client";

export function moneyToNumber(value: Prisma.Decimal | number | string | null | undefined) {
  if (value === null || value === undefined) return null;
  return Number(value);
}

export function serializeTemplateLine<T extends { quantity: Prisma.Decimal; unitPrice: Prisma.Decimal }>(line: T) {
  return {
    ...line,
    quantity: moneyToNumber(line.quantity),
    unitPrice: moneyToNumber(line.unitPrice),
  };
}

export function serializeTemplate<T extends { lines?: Array<{ quantity: Prisma.Decimal; unitPrice: Prisma.Decimal }> }>(template: T) {
  return {
    ...template,
    lines: template.lines?.map(serializeTemplateLine),
  };
}

export function serializeLine<T extends { quantity: Prisma.Decimal; unitPrice: Prisma.Decimal }>(line: T) {
  return {
    ...line,
    quantity: moneyToNumber(line.quantity),
    unitPrice: moneyToNumber(line.unitPrice),
  };
}

export function serializeDevis<T extends { amount: Prisma.Decimal; lines?: Array<{ quantity: Prisma.Decimal; unitPrice: Prisma.Decimal }> }>(devis: T) {
  return {
    ...devis,
    amount: moneyToNumber(devis.amount),
    lines: devis.lines?.map(serializeLine),
  };
}

export function serializeFacture<T extends { amount: Prisma.Decimal; lines?: Array<{ quantity: Prisma.Decimal; unitPrice: Prisma.Decimal }> }>(facture: T) {
  return {
    ...facture,
    amount: moneyToNumber(facture.amount),
    lines: facture.lines?.map(serializeLine),
  };
}
