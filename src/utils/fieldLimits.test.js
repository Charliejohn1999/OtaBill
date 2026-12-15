import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_LINE_QUANTITY, MAX_LINE_UNIT_PRICE, TEXT_LIMITS } from "./fieldLimits";

const backend = readFileSync(new URL("../../backend/src/domain/limits.ts", import.meta.url), "utf8");
const numberOf = (text) => Number(text.replaceAll("_", ""));
const constant = (name) => numberOf(backend.match(new RegExp(`export const ${name} = ([\\d_]+);`))[1]);
const backendTextLimits = Object.fromEntries(
  [...backend.match(/export const TEXT_LIMITS = \{([\s\S]*?)\n\} as const;/)[1].matchAll(/^\s+(\w+): ([\d_]+),/gm)]
    .map(([, key, value]) => [key, numberOf(value)]),
);

describe("fieldLimits", () => {
  it("garde les mêmes bornes numériques que le serveur", () => {
    expect(MAX_LINE_QUANTITY).toBe(constant("MAX_LINE_QUANTITY"));
    expect(MAX_LINE_UNIT_PRICE).toBe(constant("MAX_LINE_UNIT_PRICE"));
  });

  it("garde les mêmes longueurs maximales que le serveur", () => {
    expect(Object.keys(backendTextLimits).length).toBeGreaterThan(20);
    for (const [key, limit] of Object.entries(TEXT_LIMITS)) {
      expect(backendTextLimits[key], key).toBe(limit);
    }
  });
});
