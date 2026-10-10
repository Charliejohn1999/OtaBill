import { describe, it, expect } from "vitest";
import { isAssujetti, computeBreakdown } from "./vat.js";

// Miroir frontend de la TVA (semaine 7). Régression protégée : totaux
// HT/TVA/TTC de l'éditeur.

const CH_INFO = {
  defaultCode: "STANDARD",
  rates: [
    { code: "STANDARD", ratePpm: 81000 },
    { code: "REDUCED", ratePpm: 26000 },
    { code: "ZERO", ratePpm: 0 },
  ],
};
const FRANCHISE_INFO = { defaultCode: "ZERO", rates: [{ code: "ZERO", ratePpm: 0 }] };

describe("isAssujetti", () => {
  it("vrai quand le taux par défaut n'est pas ZERO", () => {
    expect(isAssujetti(CH_INFO)).toBe(true);
    expect(isAssujetti(FRANCHISE_INFO)).toBe(false);
    expect(isAssujetti(null)).toBe(false);
  });
});

describe("computeBreakdown", () => {
  it("franchise : TTC = HT, aucune TVA", () => {
    const b = computeBreakdown([{ qty: 2, price: 150 }, { qty: 1, price: 50 }], FRANCHISE_INFO);
    expect(b.net).toBe(350);
    expect(b.vat).toBe(0);
    expect(b.total).toBe(350);
    expect(b.exempt).toBe(true);
    expect(b.byRate).toEqual([]);
  });

  it("assujetti : agrège la TVA par taux", () => {
    const b = computeBreakdown([
      { qty: 1, price: 1000, vatRateCode: "STANDARD" },
      { qty: 1, price: 200, vatRateCode: "STANDARD" },
      { qty: 1, price: 50, vatRateCode: "REDUCED" },
    ], CH_INFO);
    expect(b.net).toBe(1250);
    // 8,1 % de 1200 + 2,6 % de 50
    expect(b.vat).toBeCloseTo(1200 * 0.081 + 50 * 0.026, 6);
    expect(b.byRate.length).toBe(2);
    expect(b.exempt).toBe(false);
    expect(b.byRate[0].label).toBe("TVA 8,1 %");
  });

  it("assujetti sans code de ligne : retombe sur le taux par défaut", () => {
    const b = computeBreakdown([{ qty: 1, price: 100 }], CH_INFO);
    expect(b.vat).toBeCloseTo(8.1, 6);
  });
});


it("rounds each line and aggregated VAT to cents, symmetrically for credits", () => {
  expect(computeBreakdown([{ qty: 1, price: 5 }], CH_INFO).total).toBe(5.41);
  expect(computeBreakdown([{ qty: 1, price: -5 }], CH_INFO).total).toBe(-5.41);
  expect(computeBreakdown([{ qty: 0.5, price: 1.01 }], FRANCHISE_INFO).total).toBe(0.51);
});
