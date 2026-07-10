import assert from "node:assert/strict";
import test from "node:test";
import { evaluateReminder } from "./reminderPolicy.js";

const base = { status: "SENT", now: new Date("2026-07-20T12:00:00Z"), sentStages: [] as number[] };
function due(daysAgo: number) {
  const d = new Date(base.now.getTime());
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d;
}

test("a facture not yet due is not reminded", () => {
  const r = evaluateReminder({ ...base, dueDate: due(-2) }); // échéance dans 2 jours
  assert.equal(r.eligible, false);
});

test("J+3 triggers stage 1 (cordial)", () => {
  const r = evaluateReminder({ ...base, dueDate: due(3) });
  assert.equal(r.eligible, true);
  if (r.eligible) { assert.equal(r.stage, 1); assert.equal(r.tone, "CORDIAL"); assert.equal(r.daysOverdue, 3); }
});

test("J+7 triggers stage 2 (neutral)", () => {
  const r = evaluateReminder({ ...base, dueDate: due(7) });
  assert.equal(r.eligible, true);
  if (r.eligible) { assert.equal(r.stage, 2); assert.equal(r.tone, "NEUTRAL"); }
});

test("J+14 triggers stage 3 (firm)", () => {
  const r = evaluateReminder({ ...base, dueDate: due(20) });
  assert.equal(r.eligible, true);
  if (r.eligible) { assert.equal(r.stage, 3); assert.equal(r.tone, "FIRM"); }
});

test("a paid facture is never reminded", () => {
  assert.equal(evaluateReminder({ ...base, status: "PAID", dueDate: due(30) }).eligible, false);
});

test("a cancelled facture is never reminded", () => {
  assert.equal(evaluateReminder({ ...base, status: "CANCELLED", dueDate: due(30) }).eligible, false);
});

test("a facture without a due date is never reminded", () => {
  assert.equal(evaluateReminder({ ...base, dueDate: null }).eligible, false);
});

test("the applicable stage already sent yields no reminder", () => {
  // J+7 -> palier 2 applicable, mais déjà envoyé.
  assert.equal(evaluateReminder({ ...base, dueDate: due(7), sentStages: [2] }).eligible, false);
});

test("the highest reached unsent stage wins", () => {
  // J+9 : paliers 1 et 2 atteints. Palier 2 non envoyé -> palier 2.
  const r = evaluateReminder({ ...base, dueDate: due(9), sentStages: [1] });
  assert.equal(r.eligible, true);
  if (r.eligible) assert.equal(r.stage, 2);
});
