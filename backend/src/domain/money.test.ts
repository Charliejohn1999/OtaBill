import assert from "node:assert/strict";
import test from "node:test";
import { fromCents, lineTotalCents, roundToFiveCents, toCents, toMilli, vatAmountCents } from "./money.js";
import { normalizeLines, totalCents } from "./totals.js";
import { computeVatTotals } from "./vat.js";
import { acceptedStatusInputs, assertStatusTransition, canTransitionStatus, InvalidStatusTransitionError, parseStatus, statusLabel } from "./status.js";

test("toCents rounds classic floating point traps correctly", () => {
  assert.equal(toCents(0.1 + 0.2), 30); // 0.30000000000000004
  assert.equal(toCents(19.99), 1999);
  assert.equal(toCents(1049.575), 104958);
  assert.equal(fromCents(104958), 1049.58);
});

test("lineTotalCents multiplies milli-quantities without float drift", () => {
  // 1,5 jour à 480.10 → 720.15
  assert.equal(lineTotalCents(toMilli(1.5), toCents(480.1)), 72015);
  // 3 × 33,33 → 99,99 (pas 100,00)
  assert.equal(lineTotalCents(toMilli(3), toCents(33.33)), 9999);
  // 0,333 × 100 → 33,30
  assert.equal(lineTotalCents(333, 10000), 3330);
});

test("totalCents equals the sum of per-line rounded totals", () => {
  const lines = normalizeLines([
    { label: "A", quantity: 3, unitPrice: 33.33 },
    { label: "B", quantity: 1.5, unitPrice: 480.1 },
  ]);
  assert.equal(totalCents(lines), 9999 + 72015);
});

test("vatAmountCents computes Swiss and French rates in ppm", () => {
  assert.equal(vatAmountCents(10000, 81000), 810); // 8,1 % de 100.00
  assert.equal(vatAmountCents(10000, 200000), 2000); // 20 % de 100.00
  assert.equal(vatAmountCents(9999, 81000), 810); // arrondi au centime
});

test("roundToFiveCents implements Swiss cash rounding", () => {
  assert.equal(roundToFiveCents(9999), 10000);
  assert.equal(roundToFiveCents(9997), 9995);
  assert.equal(roundToFiveCents(9998), 10000);
  assert.equal(roundToFiveCents(10000), 10000);
});

test("credit notes exactly reverse invoice rounding, including half cents", () => {
  for (const [quantityMilli, unitPriceCts, vatRatePpm] of [[1000, 500, 81000], [500, 101, 200000], [333, 150, 26000]]) {
    const original = computeVatTotals([{ quantityMilli, unitPriceCts, vatRatePpm }]);
    const credit = computeVatTotals([{ quantityMilli, unitPriceCts: -unitPriceCts, vatRatePpm }]);
    assert.equal(credit.totalCts, -original.totalCts);
    assert.equal(credit.netCts, -original.netCts);
    assert.equal(credit.vatCts, -original.vatCts);
  }
  assert.equal(toCents(-1049.575), -104958);
});

test("parseStatus normalizes every legacy spelling to the enum", () => {
  assert.equal(parseStatus("facture", "payée"), "PAID");
  assert.equal(parseStatus("facture", "payé"), "PAID");
  assert.equal(parseStatus("facture", "réglée"), "PAID");
  assert.equal(parseStatus("facture", "impayé"), "OVERDUE");
  assert.equal(parseStatus("facture", "ENVOYÉE"), "SENT");
  assert.equal(parseStatus("facture", "émise"), "ISSUED");
  assert.equal(parseStatus("devis", "accepté"), "ACCEPTED");
  assert.equal(parseStatus("devis", "refuse"), "REFUSED");
  // Un statut de facture n'existe pas pour un devis, et inversement.
  assert.equal(parseStatus("devis", "payée"), null);
  assert.equal(parseStatus("facture", "accepté"), null);
  assert.equal(parseStatus("devis", "n'importe quoi"), null);
});

test("statusLabel exposes one canonical French label per kind", () => {
  assert.equal(statusLabel("devis", "SENT"), "envoyé");
  assert.equal(statusLabel("facture", "SENT"), "envoyée");
  assert.equal(statusLabel("facture", "ISSUED"), "émise");
  assert.equal(statusLabel("facture", "PAID"), "payée");
  assert.equal(statusLabel("facture", "OVERDUE"), "impayé");
});

test("document state machines allow only forward business transitions", () => {
  assert.equal(canTransitionStatus("facture", "DRAFT", "ISSUED"), true);
  assert.equal(canTransitionStatus("facture", "ISSUED", "SENT"), true);
  assert.equal(canTransitionStatus("facture", "SENT", "PAID"), true);
  assert.equal(canTransitionStatus("facture", "PAID", "SENT"), false);
  assert.equal(canTransitionStatus("avoir", "DRAFT", "ISSUED"), true);
  assert.equal(canTransitionStatus("avoir", "ISSUED", "SENT"), true);
  assert.equal(canTransitionStatus("avoir", "ISSUED", "PAID"), false);
  assert.equal(canTransitionStatus("avoir", "SENT", "OVERDUE"), false);
  assert.equal(canTransitionStatus("devis", "SENT", "ACCEPTED"), true);
  assert.equal(canTransitionStatus("devis", "ACCEPTED", "REFUSED"), false);
  assert.throws(
    () => assertStatusTransition("facture", "PAID", "OVERDUE"),
    (error: any) => error instanceof InvalidStatusTransitionError,
  );
  assert.throws(
    () => assertStatusTransition("avoir", "ISSUED", "PAID"),
    (error: any) => error instanceof InvalidStatusTransitionError,
  );
});

test("acceptedStatusInputs feeds route schemas with kind-scoped aliases", () => {
  const facture = acceptedStatusInputs("facture");
  assert.ok(facture.includes("payée"));
  assert.ok(facture.includes("impayé"));
  assert.ok(!facture.includes("accepté"));
  const devis = acceptedStatusInputs("devis");
  assert.ok(devis.includes("accepté"));
  assert.ok(!devis.includes("payée"));
});

