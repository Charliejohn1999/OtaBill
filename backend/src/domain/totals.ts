import { lineTotalCents, toCents, toMilli } from "./money.js";
import { parseUnit } from "./units.js";

// Entrée de ligne telle que reçue de l'API (unités flottantes) ; le domaine
// la convertit immédiatement en entiers et ne travaille plus qu'en entiers.
export type ApiLineInput = {
  label: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  vatRateCode?: string | null;
  unit?: string | null;
};

export type DomainLine = {
  label: string;
  description: string | null;
  quantityMilli: number;
  unitPriceCts: number;
  vatRateCode: string | null;
  unit: string | null;
};

export function normalizeLine(line: ApiLineInput): DomainLine {
  return {
    label: line.label.trim(),
    description: line.description?.trim() || null,
    quantityMilli: toMilli(line.quantity),
    unitPriceCts: toCents(line.unitPrice),
    vatRateCode: line.vatRateCode ?? null,
    unit: parseUnit(line.unit),
  };
}

export function normalizeLines(lines: ApiLineInput[]): DomainLine[] {
  return lines.map(normalizeLine);
}

// Total du document en centimes : somme des totaux de lignes (chaque ligne
// arrondie au centime, comme sur le PDF — le total est donc toujours égal à
// la somme affichée, jamais à un demi-centime près).
export function totalCents(lines: DomainLine[]): number {
  return lines.reduce((sum, line) => sum + lineTotalCents(line.quantityMilli, line.unitPriceCts), 0);
}
