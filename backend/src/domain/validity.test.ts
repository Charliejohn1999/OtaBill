import assert from "node:assert/strict";
import test from "node:test";
import { parseValidityMode, resolveValidity, DEFAULT_VALIDITY_MODE, isQuoteExpired, quoteExpiry, quoteIssueDay, quoteValidityDay } from "./validity.js";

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

const quote = (validityMode: string, date: string | null, extra: Record<string, unknown> = {}) => ({
  date, validityMode, issueDate: null, createdAt: new Date("2026-01-01T09:00:00.000Z"), validityDate: null, ...extra,
});

test("the quote day is the displayed date, whatever its writing, then the business instant", () => {
  assert.equal(quoteIssueDay(quote("ONE_MONTH", "2026-07-05")), "2026-07-05");
  assert.equal(quoteIssueDay(quote("ONE_MONTH", "05/07/2026")), "2026-07-05");
  assert.equal(quoteIssueDay(quote("ONE_MONTH", "05 juil. 2026")), "2026-07-05");
  // Pas de date lisible : jour suisse de l'instant métier, puis de la création.
  assert.equal(quoteIssueDay(quote("ONE_MONTH", null, { issueDate: new Date("2026-07-05T22:30:00.000Z") })), "2026-07-06");
  assert.equal(quoteIssueDay(quote("ONE_MONTH", null)), "2026-01-01");
});

test("one definition of the last valid day for every mode", () => {
  assert.equal(quoteValidityDay(quote("ONE_WEEK", "2026-07-10")), "2026-07-17");
  assert.equal(quoteValidityDay(quote("ONE_MONTH", "2026-01-31")), "2026-02-28");
  assert.equal(quoteValidityDay(quote("ONE_MONTH", "2026-07-05")), "2026-08-05");
  assert.equal(quoteValidityDay(quote("RECEPTION", "2026-07-10")), "2026-07-11");
  assert.equal(quoteValidityDay(quote("CUSTOM", "2026-07-10", { validityDate: new Date("2026-12-31T00:00:00.000Z") })), "2026-12-31");
  assert.equal(quoteValidityDay(quote("CUSTOM", "2026-07-10")), null);
});

test("a quote stays valid until the end of its last day, Swiss time", () => {
  const week = quote("ONE_WEEK", "2026-07-10");
  assert.deepEqual(quoteExpiry(week), new Date("2026-07-17T21:59:59.999Z"));
  assert.equal(isQuoteExpired(week, new Date("2026-07-17T21:00:00.000Z")), false);
  assert.equal(isQuoteExpired(week, new Date("2026-07-17T22:00:00.000Z")), true);
  // « À réception » : valable le jour de l'envoi et le lendemain.
  const reception = quote("RECEPTION", "2026-12-14");
  assert.equal(isQuoteExpired(reception, new Date("2026-12-15T22:00:00.000Z")), false);
  assert.equal(isQuoteExpired(reception, new Date("2026-12-15T23:00:00.000Z")), true);
  assert.equal(isQuoteExpired(quote("CUSTOM", "2026-07-10"), new Date("2030-01-01T00:00:00.000Z")), false);
});

test("the server time zone never shifts the validity", () => {
  const original = process.env.TZ;
  const week = quote("ONE_WEEK", null, { issueDate: new Date("2026-07-10T23:30:00.000Z") });
  process.env.TZ = "America/Los_Angeles";
  const a = quoteValidityDay(week);
  process.env.TZ = "Asia/Tokyo";
  const b = quoteValidityDay(week);
  process.env.TZ = original;
  // 23 h 30 UTC le 10 = le 11 en Suisse.
  assert.equal(a, "2026-07-18");
  assert.equal(b, "2026-07-18");
});
