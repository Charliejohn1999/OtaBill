import { chPack } from "./ch.js";
import { frPack } from "./fr.js";
import type { CountryCode, CountryPack } from "./types.js";
import { normalizeDocumentCurrency, type DocumentCurrency } from "../domain/currency.js";
import { normalizeCountryCode } from "./isoCountries.js";

export { countryName, ISO_COUNTRIES, normalizeCountryCode, storedCountry } from "./isoCountries.js";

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

// Devise d'un compte : celle qu'il a choisie, sinon celle de son pays (CHF
// en Suisse, EUR en France). Seule devise de repli du backend : un compte
// suisse ne retombe jamais sur l'euro (audit de décembre 2026, MET-04).
export function accountCurrency(user: { defaultCurrency?: string | null; countryCode?: string | null } | null | undefined): DocumentCurrency {
  return normalizeDocumentCurrency(user?.defaultCurrency, countryCurrency(user?.countryCode));
}

// Devise proposée à un compte de ce pays (à sa création, puis à confirmer).
export function countryCurrency(country: string | null | undefined = "CH"): DocumentCurrency {
  const pack = PACKS[(country ?? "CH") as CountryCode] ?? chPack;
  return normalizeDocumentCurrency(pack.currency);
}

// Pack correspondant à un pays saisi librement (adresse client : « CH »,
// « Suisse », « France »…), ou null s'il n'est pas couvert.
export function packForCountryName(country: string | null | undefined): CountryPack | null {
  const name = String(country ?? "").trim().toLowerCase();
  if (!name) return null;
  const code = normalizeCountryCode(name);
  if (code && code in PACKS) return PACKS[code as CountryCode];
  return Object.values(PACKS).find((pack) => pack.countryNames.includes(name)) ?? null;
}

// Libellé de l'identifiant entreprise imprimé sur un PDF pour ce pays.
export function documentIdLabelFor(country: string | null | undefined): string {
  return packForCountryName(country)?.documentIdLabel ?? "N° d'identification";
}

// Ancien texte par défaut des réglages PDF, identique pour tous les pays :
// il ne doit plus masquer la mention légale du pays de l'émetteur.
const LEGACY_DEFAULT_VAT_MENTION = /^tva non applicable,? art\.? 293 ?b du cgi\.?$/i;

// Mention TVA imprimée sous les totaux. Une TVA facturée n'a jamais de
// mention d'exonération ; sinon la mention du pays et du régime, sauf texte
// personnalisé par l'utilisateur (différent de l'ancien défaut).
export function documentVatMention(
  vat: { exempt: boolean; mention: string | null } | null | undefined,
  custom: string | null | undefined,
): string | null {
  const text = String(custom ?? "").trim();
  if (!vat) return text || null;
  if (!vat.exempt) return null;
  if (!text || LEGACY_DEFAULT_VAT_MENTION.test(text)) return vat.mention;
  return text;
}

export type { CountryCode, CountryPack, VatRate, VatRegime } from "./types.js";
