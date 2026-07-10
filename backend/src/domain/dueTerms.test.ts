import assert from "node:assert/strict";
import test from "node:test";
import { resolveDue, parseDueMode, isDueMode, DEFAULT_DUE_MODE } from "./dueTerms.js";

const ANCHOR = new Date("2026-07-10T00:00:00.000Z");

function iso(date: Date | null) {
  return date ? date.toISOString().slice(0, 10) : null;
}

// « À réception » : pas de date, libellé de repli, délai 0.
test("RECEPTION resolves to no date with an 'À réception' label", () => {
  const r = resolveDue("RECEPTION", ANCHOR);
  assert.equal(r.dueDate, null);
  assert.equal(r.due, "À réception");
  assert.equal(r.dueDays, 0);
});

// Délai en jours : date = ancrage + N jours.
test("NET terms add the delay in days to the anchor date", () => {
  assert.equal(iso(resolveDue("NET_15", ANCHOR).dueDate), "2026-07-25");
  assert.equal(iso(resolveDue("NET_30", ANCHOR).dueDate), "2026-08-09");
  assert.equal(iso(resolveDue("NET_60", ANCHOR).dueDate), "2026-09-08");
  assert.equal(resolveDue("NET_30", ANCHOR).dueDays, 30);
  assert.equal(resolveDue("NET_30", ANCHOR).due, null);
});

// Fin de mois : addition calendaire correcte (30 jours après le 10/07).
test("NET_30 crosses month boundaries correctly", () => {
  assert.equal(iso(resolveDue("NET_30", new Date("2026-01-31T00:00:00.000Z")).dueDate), "2026-03-02");
});

// Date personnalisée : utilisée telle quelle, indépendante de l'ancrage.
test("CUSTOM uses the provided date and ignores the anchor", () => {
  const r = resolveDue("CUSTOM", ANCHOR, "2026-12-31");
  assert.equal(iso(r.dueDate), "2026-12-31");
  assert.equal(r.dueDays, null);
});

test("CUSTOM with an invalid date yields no due date", () => {
  assert.equal(resolveDue("CUSTOM", ANCHOR, "pas-une-date").dueDate, null);
  assert.equal(resolveDue("CUSTOM", ANCHOR, null).dueDate, null);
});

// Robustesse du parse de mode.
test("parseDueMode falls back to the default on unknown input", () => {
  assert.equal(parseDueMode("NET_30"), "NET_30");
  assert.equal(parseDueMode("bogus"), DEFAULT_DUE_MODE);
  assert.equal(parseDueMode(undefined), DEFAULT_DUE_MODE);
  assert.equal(isDueMode("NET_45"), true);
  assert.equal(isDueMode("NET_99"), false);
});
