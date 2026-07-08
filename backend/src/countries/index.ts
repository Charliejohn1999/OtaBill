import { chPack } from "./ch.js";
import { frPack } from "./fr.js";
import type { CountryCode, CountryPack } from "./types.js";

const PACKS: Record<CountryCode, CountryPack> = {
  CH: chPack,
  FR: frPack,
};

// Point d'entrée unique du cœur applicatif : résoudre le pack du tenant une
// fois par requête, puis ne parler qu'à l'interface CountryPack.
export function packFor(country: CountryCode | string): CountryPack {
  const pack = PACKS[country as CountryCode];
  if (!pack) throw new Error(`Country pack inconnu : ${country}`);
  return pack;
}

export type { CountryCode, CountryPack, VatRate, VatRegime } from "./types.js";
