import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { countryName, FREQUENT_COUNTRY_CODES, ISO_COUNTRIES, ISO_COUNTRY_CODES, normalizeCountryCode } from "./countries";

// MET-09 (audit de décembre 2026) : le pays d'un client se choisit dans une
// liste et s'enregistre sous son code.
describe("client countries", () => {
  it("offers the same countries as the server", () => {
    const source = readFileSync(new URL("../../backend/src/countries/isoCountries.ts", import.meta.url), "utf8");
    const block = source.match(/ISO_COUNTRY_CODES: readonly string\[\] = `([^`]+)`/)[1];
    expect(ISO_COUNTRY_CODES).toEqual(block.trim().split(/\s+/));
    expect(ISO_COUNTRY_CODES).toHaveLength(250);
    expect(new Set(ISO_COUNTRY_CODES).size).toBe(250);
  });

  it("lists every country under its French name, sorted", () => {
    expect(ISO_COUNTRIES.find((country) => country.code === "CH")).toEqual({ code: "CH", name: "Suisse" });
    expect(ISO_COUNTRIES.find((country) => country.code === "BE")).toEqual({ code: "BE", name: "Belgique" });
    expect(ISO_COUNTRIES.every((country) => country.name && country.name !== country.code)).toBe(true);
    const names = ISO_COUNTRIES.map((country) => country.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "fr")));
    expect(FREQUENT_COUNTRY_CODES.every((code) => ISO_COUNTRY_CODES.includes(code))).toBe(true);
  });

  it("reads a country typed by hand before the list existed", () => {
    for (const typed of ["Belgique", " belgique ", "be", "Belgium", "Belgien"]) expect(normalizeCountryCode(typed)).toBe("BE");
    expect(normalizeCountryCode("Suisse")).toBe("CH");
    expect(normalizeCountryCode("Etats-Unis")).toBe("US");
    expect(normalizeCountryCode("UK")).toBe("GB");
    for (const typed of ["Belgik", "XX", "", null, undefined]) expect(normalizeCountryCode(typed)).toBeNull();
    expect(countryName("BE")).toBe("Belgique");
    expect(countryName("Belgik")).toBe("Belgik");
    expect(countryName(null)).toBe("");
  });
});
