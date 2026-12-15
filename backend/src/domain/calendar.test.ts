import assert from "node:assert/strict";
import test from "node:test";
import { addDays, addMonths, businessDay, businessYear, daysBetween, endOfBusinessDay, formatDay, middayOf, parseDateOnly } from "./calendar.js";

test("the business day and year follow Swiss time, not UTC", () => {
  // 31 décembre 23:30 UTC = 1er janvier 00:30 en Suisse.
  const newYear = new Date("2026-12-31T23:30:00.000Z");
  assert.equal(businessDay(newYear), "2027-01-01");
  assert.equal(businessYear(newYear), 2027);
  // En été (UTC+2), 22:30 UTC est déjà le lendemain.
  assert.equal(businessDay(new Date("2026-07-14T22:30:00.000Z")), "2026-07-15");
  assert.equal(businessDay(new Date("2026-07-14T21:30:00.000Z")), "2026-07-14");
});

test("the end of a business day is 23:59:59.999 in Switzerland, in winter, in summer and on clock changes", () => {
  assert.equal(endOfBusinessDay("2026-12-15").toISOString(), "2026-12-15T22:59:59.999Z");
  assert.equal(endOfBusinessDay("2026-07-15").toISOString(), "2026-07-15T21:59:59.999Z");
  // Passage à l'heure d'été (29 mars 2026) et d'hiver (25 octobre 2026).
  assert.equal(endOfBusinessDay("2026-03-29").toISOString(), "2026-03-29T21:59:59.999Z");
  assert.equal(endOfBusinessDay("2026-10-25").toISOString(), "2026-10-25T22:59:59.999Z");
  for (const day of ["2026-12-15", "2026-07-15", "2026-03-29", "2026-10-25"]) {
    assert.equal(businessDay(endOfBusinessDay(day)), day);
    assert.equal(businessDay(middayOf(day)), day);
  }
  assert.equal(middayOf("2026-12-15").toISOString(), "2026-12-15T11:00:00.000Z");
});

test("calendar arithmetic clamps months and crosses years", () => {
  assert.equal(addDays("2026-12-15", 30), "2027-01-14");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2028-01-31", 1), "2028-02-29");
  assert.equal(addMonths("2026-12-15", 1), "2027-01-15");
  assert.equal(daysBetween("2026-12-15", "2027-01-14"), 30);
  assert.equal(daysBetween("2026-12-15", "2026-12-10"), -5);
});

test("every date spelling found in the data is read as the same day", () => {
  for (const text of ["2026-12-15", "15/12/2026", "15.12.2026", "15 déc. 2026", "15 dec 2026", "15 décembre 2026", "2026-12-15T10:00:00.000Z"]) {
    assert.equal(parseDateOnly(text), "2026-12-15", text);
  }
  assert.equal(parseDateOnly("01 août 2026"), "2026-08-01");
  assert.equal(parseDateOnly("2026-12-31T23:30:00.000Z"), "2027-01-01");
  assert.equal(parseDateOnly(new Date("2026-12-15T22:59:59.999Z")), "2026-12-15");
  for (const text of ["", null, undefined, "À réception", "31/02/2026", "2026-13-01", "demain"]) {
    assert.equal(parseDateOnly(text as any), null, String(text));
  }
  assert.equal(formatDay("2026-12-05"), "05.12.2026");
});
