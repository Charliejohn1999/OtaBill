import assert from "node:assert/strict";
import test from "node:test";
import { parseValidityMode, resolveValidity, DEFAULT_VALIDITY_MODE } from "./validity.js";

test("default validity mode is one month", () => {
  assert.equal(DEFAULT_VALIDITY_MODE, "ONE_MONTH");
});

test("parseValidityMode falls back to the default for unknown input", () => {
  assert.equal(parseValidityMode("ONE_WEEK"), "ONE_WEEK");
  assert.equal(parseValidityMode("CUSTOM"), "CUSTOM");
  assert.equal(parseValidityMode("bogus"), DEFAULT_VALIDITY_MODE);
  assert.equal(parseValidityMode(null), DEFAULT_VALIDITY_MODE);
  assert.equal(parseValidityMode(undefined), DEFAULT_VALIDITY_MODE);
});

test("resolveValidity maps modes to days, months, or an explicit date", () => {
  assert.deepEqual(resolveValidity("RECEPTION"), { validityDays: 0, validityMonths: null, validityDate: null });
  assert.deepEqual(resolveValidity("ONE_WEEK"), { validityDays: 7, validityMonths: null, validityDate: null });
  assert.deepEqual(resolveValidity("ONE_MONTH"), { validityDays: null, validityMonths: 1, validityDate: null });

  const custom = resolveValidity("CUSTOM", "2026-08-31");
  assert.equal(custom.validityDays, null);
  assert.equal(custom.validityMonths, null);
  assert.equal(custom.validityDate, "2026-08-31");

  // CUSTOM sans date : pas de repli silencieux sur un délai.
  assert.deepEqual(resolveValidity("CUSTOM", null), { validityDays: null, validityMonths: null, validityDate: null });
});
