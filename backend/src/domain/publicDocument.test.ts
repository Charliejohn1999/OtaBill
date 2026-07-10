import assert from "node:assert/strict";
import test from "node:test";
import { resolveDevisExpiry, isDevisExpired } from "./publicDocument.js";

function ymd(date: Date | null) {
  return date ? date.toISOString().slice(0, 10) : null;
}

// La date métier (issueDate) pilote l'expiration, PAS createdAt.
test("expiry is anchored on the business date, not the technical creation date", () => {
  const createdAt = new Date("2026-07-02T09:00:00Z"); // persistance
  const issueDate = new Date("2026-07-05T00:00:00Z"); // date métier
  // Ancrage sur issueDate -> 05/07 + 1 mois = 05/08 (et non 02/08).
  assert.equal(ymd(resolveDevisExpiry({ validityMode: "ONE_MONTH", anchorDate: issueDate })), "2026-08-05");
  assert.notEqual(ymd(resolveDevisExpiry({ validityMode: "ONE_MONTH", anchorDate: issueDate })), ymd(resolveDevisExpiry({ validityMode: "ONE_MONTH", anchorDate: createdAt })));
});

test("one week validity", () => {
  assert.equal(ymd(resolveDevisExpiry({ validityMode: "ONE_WEEK", anchorDate: new Date("2026-07-10T00:00:00Z") })), "2026-07-17");
});

test("one calendar month validity crosses month lengths", () => {
  assert.equal(ymd(resolveDevisExpiry({ validityMode: "ONE_MONTH", anchorDate: new Date("2026-01-31T00:00:00Z") })), "2026-02-28");
});

test("custom validity uses the explicit date", () => {
  assert.equal(ymd(resolveDevisExpiry({ validityMode: "CUSTOM", validityDate: new Date("2026-12-31T00:00:00Z"), anchorDate: new Date("2026-07-10T00:00:00Z") })), "2026-12-31");
});

// La date métier ne doit pas glisser d'un jour selon le fuseau : on calcule en
// UTC, donc une même instant issueDate donne la même date d'expiration.
test("timezone does not shift the business expiry by a day", () => {
  const anchor = new Date("2026-07-10T23:30:00Z");
  const original = process.env.TZ;
  process.env.TZ = "America/Los_Angeles";
  const a = ymd(resolveDevisExpiry({ validityMode: "ONE_WEEK", anchorDate: anchor }));
  process.env.TZ = "Asia/Tokyo";
  const b = ymd(resolveDevisExpiry({ validityMode: "ONE_WEEK", anchorDate: anchor }));
  process.env.TZ = original;
  assert.equal(a, "2026-07-17");
  assert.equal(b, "2026-07-17");
});

test("isDevisExpired compares against now", () => {
  const past = new Date();
  past.setMonth(past.getMonth() - 2);
  assert.equal(isDevisExpired({ validityMode: "ONE_MONTH", anchorDate: past }), true);
  const recent = new Date();
  assert.equal(isDevisExpired({ validityMode: "ONE_MONTH", anchorDate: recent }), false);
});
