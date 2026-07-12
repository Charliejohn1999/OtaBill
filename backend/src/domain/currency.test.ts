import assert from "node:assert/strict";
import test from "node:test";
import { normalizeDocumentCurrency } from "./currency.js";

test("normalizes an allowed document currency", () => {
  assert.equal(normalizeDocumentCurrency(" eur ", "CHF"), "EUR");
});

test("uses the Country Pack currency for missing or invalid profile values", () => {
  assert.equal(normalizeDocumentCurrency(null, "EUR"), "EUR");
  assert.equal(normalizeDocumentCurrency("BTC", "CHF"), "CHF");
});
