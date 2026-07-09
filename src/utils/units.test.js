import { describe, it, expect } from "vitest";
import { normalizeUnit, unitLabel, UNIT_OPTIONS, DEFAULT_UNIT_CODE } from "./units.js";

// L'app manipule un code stable ; le libellé n'est qu'un affichage. Ces tests
// verrouillent le mapping (miroir de backend/src/domain/units.ts).

describe("normalizeUnit", () => {
  it("garde un code connu, sinon retombe sur le forfait", () => {
    expect(normalizeUnit("hour")).toBe("hour");
    expect(normalizeUnit("flat")).toBe("flat");
    expect(normalizeUnit("")).toBe(DEFAULT_UNIT_CODE);
    expect(normalizeUnit(null)).toBe(DEFAULT_UNIT_CODE);
    expect(normalizeUnit("bogus")).toBe(DEFAULT_UNIT_CODE);
  });
});

describe("unitLabel", () => {
  it("mappe chaque code vers son libellé français", () => {
    expect(unitLabel("flat")).toBe("Forfait");
    expect(unitLabel("unit")).toBe("Unité");
    expect(unitLabel("hour")).toBe("Heure");
    expect(unitLabel("day")).toBe("Jour");
    expect(unitLabel("minute")).toBe("Minute");
    expect(unitLabel("bogus")).toBe("Forfait");
  });
});

describe("UNIT_OPTIONS", () => {
  it("expose forfait, unité, heure, jour, minute", () => {
    expect(UNIT_OPTIONS.map((u) => u.code)).toEqual(["flat", "unit", "hour", "day", "minute"]);
  });
});
