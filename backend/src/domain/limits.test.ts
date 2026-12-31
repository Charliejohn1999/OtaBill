import assert from "node:assert/strict";
import test from "node:test";
import { assertDocumentTotalWithinLimit, InputLimitError, MAX_DOCUMENT_TOTAL_CTS, MAX_LINE_QUANTITY, MAX_LINE_UNIT_PRICE } from "./limits.js";
import { lineTotalCents, toCents, toMilli } from "./money.js";

const POSTGRES_INT_MAX = 2_147_483_647;

test("line maxima fit a PostgreSQL integer once converted to stored units", () => {
  assert.ok(toMilli(MAX_LINE_QUANTITY) <= POSTGRES_INT_MAX);
  assert.ok(toCents(MAX_LINE_UNIT_PRICE) <= POSTGRES_INT_MAX);
  assert.ok(MAX_DOCUMENT_TOTAL_CTS <= POSTGRES_INT_MAX);
  // La pire ligne acceptée par les schémas reste un entier exact en
  // JavaScript ; cent lignes pareilles sont refusées par le contrôle du total.
  const worstLine = lineTotalCents(toMilli(MAX_LINE_QUANTITY), toCents(MAX_LINE_UNIT_PRICE));
  assert.ok(Number.isSafeInteger(worstLine));
  assert.throws(() => assertDocumentTotalWithinLimit(worstLine * 100), InputLimitError);
});

test("a document total is accepted up to the limit and refused beyond, in both signs", () => {
  assert.doesNotThrow(() => assertDocumentTotalWithinLimit(0));
  assert.doesNotThrow(() => assertDocumentTotalWithinLimit(MAX_DOCUMENT_TOTAL_CTS));
  assert.doesNotThrow(() => assertDocumentTotalWithinLimit(-MAX_DOCUMENT_TOTAL_CTS));
  for (const total of [MAX_DOCUMENT_TOTAL_CTS + 1, -MAX_DOCUMENT_TOTAL_CTS - 1, Number.NaN, Number.POSITIVE_INFINITY, 1e21]) {
    assert.throws(() => assertDocumentTotalWithinLimit(total), (error: unknown) => {
      assert.ok(error instanceof InputLimitError);
      assert.equal(error.statusCode, 400);
      assert.match(error.message, /^Le total du document dépasse le maximum accepté \(20.000.000,00\)\./);
      return true;
    });
  }
});
