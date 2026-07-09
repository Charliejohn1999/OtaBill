import assert from "node:assert/strict";
import test from "node:test";
import { parseUnit, unitLabel, DEFAULT_UNIT_CODE } from "./units.js";

test("parseUnit accepts known codes and rejects the rest", () => {
  assert.equal(parseUnit("hour"), "hour");
  assert.equal(parseUnit("flat"), "flat");
  assert.equal(parseUnit("bogus"), null);
  assert.equal(parseUnit(null), null);
  assert.equal(parseUnit(undefined), null);
});

test("unitLabel maps codes to French labels, unknown -> Forfait", () => {
  assert.equal(unitLabel("hour"), "Heure");
  assert.equal(unitLabel("day"), "Jour");
  assert.equal(unitLabel("minute"), "Minute");
  assert.equal(unitLabel("unit"), "Unité");
  assert.equal(unitLabel(null), "Forfait");
  assert.equal(unitLabel("bogus"), "Forfait");
  assert.equal(unitLabel(DEFAULT_UNIT_CODE), "Forfait");
});
