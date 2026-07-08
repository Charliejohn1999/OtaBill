import type { CountryPack, VatRegime } from "../countries/types.js";
import { lineTotalCents, vatAmountCents } from "./money.js";

// TVA de document : les taux sont résolus via le Country Pack au moment de
// l'écriture et FIGÉS sur les lignes (vatRateCode + vatRatePpm) — un document
// ne recalcule jamais ses taux. La TVA est agrégée PAR TAUX sur la base
// cumulée (pratique standard FR/CH : évite la dérive d'arrondi par ligne).

export type VatLine = {
  quantityMilli: number;
  unitPriceCts: number;
  vatRatePpm: number | null;
};

export type VatBreakdownEntry = {
  ratePpm: number;
  baseCts: number;
  vatCts: number;
};

export type VatTotals = {
  netCts: number;
  vatCts: number;
  totalCts: number; // TTC
  byRate: VatBreakdownEntry[];
};

export function computeVatTotals(lines: VatLine[]): VatTotals {
  const bases = new Map<number, number>();
  let netCts = 0;

  for (const line of lines) {
    const base = lineTotalCents(line.quantityMilli, line.unitPriceCts);
    netCts += base;
    const rate = line.vatRatePpm ?? 0;
    bases.set(rate, (bases.get(rate) ?? 0) + base);
  }

  const byRate: VatBreakdownEntry[] = [...bases.entries()]
    .filter(([ratePpm]) => ratePpm > 0)
    .sort((a, b) => b[0] - a[0])
    .map(([ratePpm, baseCts]) => ({ ratePpm, baseCts, vatCts: vatAmountCents(baseCts, ratePpm) }));

  const vatCts = byRate.reduce((sum, entry) => sum + entry.vatCts, 0);
  return { netCts, vatCts, totalCts: netCts + vatCts, byRate };
}

type UnresolvedLine = { vatRateCode?: string | null } & Record<string, unknown>;

// Résout le taux de chaque ligne : code demandé par l'éditeur s'il existe
// dans les taux en vigueur du pays, sinon taux par défaut du régime.
// La valeur ppm est figée sur la ligne.
export async function assignVatRates<T extends UnresolvedLine>(
  prisma: any,
  pack: CountryPack,
  regime: VatRegime,
  lines: T[],
  at: Date = new Date(),
): Promise<Array<T & { vatRateCode: string; vatRatePpm: number }>> {
  const rates = await pack.vatRates(prisma, at);
  const byCode = new Map(rates.map((r) => [r.code, r]));
  const fallbackCode = pack.defaultVatRateCode(regime);
  const fallback = byCode.get(fallbackCode) ?? { code: "ZERO", ratePpm: 0 };

  return lines.map((line) => {
    const requested = line.vatRateCode ? byCode.get(line.vatRateCode) : null;
    const rate = requested ?? fallback;
    return { ...line, vatRateCode: rate.code, vatRatePpm: rate.ratePpm };
  });
}
