import assert from "node:assert/strict";
import test from "node:test";
import { resolveDue, parseDueMode, isDueMode, DEFAULT_DUE_MODE } from "./dueTerms.js";

const ANCHOR = new Date("2026-07-10T00:00:00.000Z");

function iso(date: Date | null) {
  return date ? date.toISOString().slice(0, 10) : null;
}

// « À réception » : échéance le jour même de la facture, libellé conservé
// (audit de décembre 2026, MET-06 : sans date, jamais en retard ni relancée).
test("RECEPTION is due on the invoice day and keeps its 'À réception' label", () => {
  const r = resolveDue("RECEPTION", ANCHOR);
  assert.deepEqual(r.dueDate, new Date("2026-07-10T21:59:59.999Z"));
  assert.equal(r.due, "À réception");
  assert.equal(r.dueDays, 0);
});

// Une échéance est un jour : elle tombe à la fin de ce jour, en heure suisse
// (MET-15), été comme hiver.
test("a due date is the end of the Swiss day, never an hour in the day", () => {
  assert.deepEqual(resolveDue("NET_30", new Date("2026-07-10T14:23:00.000Z")).dueDate, new Date("2026-08-09T21:59:59.999Z"));
  assert.deepEqual(resolveDue("NET_30", new Date("2026-11-25T08:00:00.000Z")).dueDate, new Date("2026-12-25T22:59:59.999Z"));
  // 23 h 30 UTC le 31 décembre : déjà le 1er janvier en Suisse.
  assert.deepEqual(resolveDue("NET_15", new Date("2026-12-31T23:30:00.000Z")).dueDate, new Date("2027-01-16T22:59:59.999Z"));
  assert.deepEqual(resolveDue("CUSTOM", ANCHOR, "2026-12-31").dueDate, new Date("2026-12-31T22:59:59.999Z"));
  assert.deepEqual(resolveDue("CUSTOM", ANCHOR, "31/12/2026").dueDate, new Date("2026-12-31T22:59:59.999Z"));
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
