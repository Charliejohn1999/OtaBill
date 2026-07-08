import assert from "node:assert/strict";
import test from "node:test";
import { computeVatTotals, assignVatRates } from "./vat.js";
import { packFor } from "../countries/index.js";
import { VAT_SEED } from "../countries/vatSeed.js";

// Stub prisma : mêmes taux seedés que la migration (source unique VAT_SEED).
function prismaStub() {
  return {
    vatRateSchedule: {
      findMany: async ({ where, orderBy }: any) => {
        const at: Date = where.validFrom.lte;
        const rows = VAT_SEED
          .filter((r) => r.country === where.country)
          .filter((r) => new Date(r.validFrom) <= at)
          .filter((r) => r.validTo === null || new Date(r.validTo) >= at)
          .map((r) => ({ ...r, validFrom: new Date(r.validFrom), validTo: r.validTo ? new Date(r.validTo) : null }));
        if (orderBy?.ratePpm === "desc") rows.sort((a, b) => b.ratePpm - a.ratePpm);
        return rows;
      },
    },
  };
}

test("computeVatTotals : franchise (taux nuls) → TTC = HT, pas de ventilation", () => {
  const totals = computeVatTotals([
    { quantityMilli: 1000, unitPriceCts: 30000, vatRatePpm: 0 },
    { quantityMilli: 6000, unitPriceCts: 10000, vatRatePpm: null },
  ]);
  assert.equal(totals.netCts, 30000 + 60000);
  assert.equal(totals.vatCts, 0);
  assert.equal(totals.totalCts, 90000);
  assert.deepEqual(totals.byRate, []);
});

test("computeVatTotals : agrège la TVA par taux sur la base cumulée", () => {
  // 8,1 % sur (1000.00 + 200.00) et 2,6 % sur 50.00
  const totals = computeVatTotals([
    { quantityMilli: 1000, unitPriceCts: 100000, vatRatePpm: 81000 },
    { quantityMilli: 1000, unitPriceCts: 20000, vatRatePpm: 81000 },
    { quantityMilli: 1000, unitPriceCts: 5000, vatRatePpm: 26000 },
  ]);
  assert.equal(totals.netCts, 125000);
  // La TVA est calculée sur la base cumulée par taux, pas ligne à ligne.
  const vat81 = Math.round((120000 * 81000) / 1_000_000); // 9720
  const vat26 = Math.round((5000 * 26000) / 1_000_000); // 130
  assert.equal(totals.vatCts, vat81 + vat26);
  assert.equal(totals.totalCts, 125000 + vat81 + vat26);
  assert.equal(totals.byRate.length, 2);
  // Ventilation triée par taux décroissant.
  assert.equal(totals.byRate[0].ratePpm, 81000);
  assert.equal(totals.byRate[0].baseCts, 120000);
  assert.equal(totals.byRate[1].ratePpm, 26000);
});

test("assignVatRates (assujetti CH) : code demandé figé en ppm, défaut STANDARD", async () => {
  const pack = packFor("CH");
  const lines = await assignVatRates(prismaStub(), pack, "ASSUJETTI", [
    { vatRateCode: "REDUCED", label: "Livre" },
    { vatRateCode: null, label: "Conseil" }, // → défaut STANDARD
    { vatRateCode: "INEXISTANT", label: "X" }, // → défaut STANDARD
  ], new Date("2026-07-01"));

  assert.equal(lines[0].vatRateCode, "REDUCED");
  assert.equal(lines[0].vatRatePpm, 26000);
  assert.equal(lines[1].vatRateCode, "STANDARD");
  assert.equal(lines[1].vatRatePpm, 81000);
  assert.equal(lines[2].vatRateCode, "STANDARD");
});

test("assignVatRates (franchise) : tout retombe sur ZERO", async () => {
  const pack = packFor("FR");
  const lines = await assignVatRates(prismaStub(), pack, "FRANCHISE", [
    { vatRateCode: "STANDARD", label: "X" }, // demandé mais ignoré ? non : demandé existe → STANDARD
    { vatRateCode: null, label: "Y" }, // → défaut ZERO
  ], new Date("2026-07-01"));
  // Un code explicitement demandé et valide est respecté même en franchise :
  // c'est l'éditeur qui décide, le défaut ne s'applique qu'à l'absence de code.
  assert.equal(lines[0].vatRateCode, "STANDARD");
  assert.equal(lines[0].vatRatePpm, 200000);
  assert.equal(lines[1].vatRateCode, "ZERO");
  assert.equal(lines[1].vatRatePpm, 0);
});

test("validateForIssue (CH) : émetteur/client complets requis, n° TVA si assujetti", () => {
  const pack = packFor("CH");
  const complete = {
    emitter: { company: "Studio", address: "Rue 1", postalCode: "1000", city: "Lausanne", vatRegime: "FRANCHISE" },
    client: { name: "Client", addressLine1: "Grand-Rue 10", city: "Genève" },
    lines: [{ label: "Conseil", vatRatePpm: 0 }],
  };
  assert.deepEqual(pack.validateForIssue(complete), []);

  // Émetteur sans adresse → problème signalé.
  const noAddress = pack.validateForIssue({ ...complete, emitter: { company: "Studio", vatRegime: "FRANCHISE" } });
  assert.ok(noAddress.some((m) => /adresse/i.test(m)));

  // Assujetti sans n° TVA → problème.
  const assujetti = pack.validateForIssue({
    ...complete,
    emitter: { ...complete.emitter, vatRegime: "ASSUJETTI", vatNumber: null },
  });
  assert.ok(assujetti.some((m) => /IDE/.test(m)));

  // Assujetti avec IDE valide et taux par ligne → conforme.
  const ok = pack.validateForIssue({
    ...complete,
    emitter: { ...complete.emitter, vatRegime: "ASSUJETTI", vatNumber: "CHE-123.456.789 TVA" },
    lines: [{ label: "Conseil", vatRatePpm: 81000 }],
  });
  assert.deepEqual(ok, []);
});

test("validateForIssue (FR) : n° TVA intracommunautaire si assujetti", () => {
  const pack = packFor("FR");
  const base = {
    emitter: { company: "SASU", address: "1 rue X", postalCode: "75001", city: "Paris", vatRegime: "ASSUJETTI" as string, vatNumber: null as string | null },
    client: { name: "Client", addressLine1: "2 rue Y", city: "Lyon" },
    lines: [{ label: "Dev", vatRatePpm: 200000 }],
  };
  assert.ok(pack.validateForIssue(base).some((m) => /TVA intracommunautaire/.test(m)));
  assert.deepEqual(pack.validateForIssue({ ...base, emitter: { ...base.emitter, vatNumber: "FR12345678901" } }), []);
});
