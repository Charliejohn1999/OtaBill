import { describe, expect, it } from "vitest";
import { needsLogoSearch as needsSearch } from "./logoSearch";

describe("recherche automatique du logo", () => {
  const recent = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const old = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();

  it("cherche une entreprise jamais cherchée, puis de nouveau après 14 jours sans résultat", () => {
    expect(needsSearch({ logoSource: null })).toBe(true);
    expect(needsSearch({ logoSource: "site" })).toBe(false);
    expect(needsSearch({ logoSource: "off" })).toBe(false);
    expect(needsSearch({ logoSource: "none", logoUpdatedAt: recent })).toBe(false);
    expect(needsSearch({ logoSource: "none", logoUpdatedAt: old })).toBe(true);
  });

  it("SEC-04 ne cherche jamais un particulier, même jamais cherché", () => {
    expect(needsSearch({ logoSource: null, isIndividual: true })).toBe(false);
    expect(needsSearch({ logoSource: "none", logoUpdatedAt: old, isIndividual: true })).toBe(false);
  });
});
