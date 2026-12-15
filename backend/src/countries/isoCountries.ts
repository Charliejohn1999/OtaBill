// Pays d'une adresse (fiche client) : code ISO 3166-1 alpha-2, nom français
// pour l'affichage. Audit de décembre 2026, MET-09 : le pays était un texte
// libre, « Belgique » bloquait l'émission d'une QR-facture alors que « BE »
// passait. La fiche client propose maintenant cette liste et enregistre le
// code ; un ancien texte libre reconnu (« Belgique », « Deutschland ») est lu
// comme son code.
//
// Les 249 codes officiels, plus XK (Kosovo, code d'usage des IBAN). Même
// liste que `src/data/countries.js` côté interface (un test les compare).
export const ISO_COUNTRY_CODES: readonly string[] = `
AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL
BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV
CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD
GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM
IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK
LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW
MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR
PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS
ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY
UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW XK
`.trim().split(/\s+/);

const CODES = new Set(ISO_COUNTRY_CODES);

function regionNames(locale: string): (code: string) => string {
  try {
    const names = new Intl.DisplayNames(locale, { type: "region" });
    return (code) => names.of(code) ?? code;
  } catch {
    return (code) => code;
  }
}

const frenchName = regionNames("fr");

// Minuscules, sans accents ni ponctuation : « Côte d’Ivoire » et
// « cote d'ivoire » se valent.
function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

// Noms sous lesquels un pays a pu être saisi à la main : français, anglais,
// allemand et italien, puis quelques usages courants.
const ALIASES = new Map<string, string>();
for (const locale of ["it", "de", "en", "fr"]) {
  const nameOf = regionNames(locale);
  for (const code of ISO_COUNTRY_CODES) {
    const name = nameOf(code);
    if (name !== code) ALIASES.set(fold(name), code);
  }
}
for (const [alias, code] of [
  ["usa", "US"], ["etats unis d amerique", "US"], ["united states of america", "US"],
  ["uk", "GB"], ["angleterre", "GB"], ["england", "GB"], ["grande bretagne", "GB"], ["great britain", "GB"], ["ecosse", "GB"], ["scotland", "GB"],
  ["hollande", "NL"], ["holland", "NL"], ["republique tcheque", "CZ"], ["czech republic", "CZ"],
  ["hong kong", "HK"], ["macao", "MO"], ["coree", "KR"], ["korea", "KR"], ["turkey", "TR"], ["turkiye", "TR"],
  ["congo", "CG"], ["rdc", "CD"], ["emirats", "AE"], ["uae", "AE"], ["macedoine", "MK"], ["birmanie", "MM"],
] as const) ALIASES.set(alias, code);

// Code ISO d'un pays saisi sous n'importe quelle forme reconnue, sinon null.
export function normalizeCountryCode(raw: string | null | undefined): string | null {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  if (/^[A-Za-z]{2}$/.test(text) && CODES.has(text.toUpperCase())) return text.toUpperCase();
  return ALIASES.get(fold(text)) ?? null;
}

// Nom français d'un pays (« BE » → « Belgique »). Un texte non reconnu est
// rendu tel quel : il a été saisi par l'utilisateur, on ne l'efface pas.
export function countryName(raw: string | null | undefined): string {
  const code = normalizeCountryCode(raw);
  return code ? frenchName(code) : String(raw ?? "").trim();
}

// Valeur enregistrée sur une fiche : le code quand le pays est reconnu.
export function storedCountry(raw: string | null | undefined): string | null {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  return normalizeCountryCode(text) ?? text;
}

// Liste proposée par l'interface, triée par nom français.
export const ISO_COUNTRIES: ReadonlyArray<{ code: string; name: string }> = ISO_COUNTRY_CODES
  .map((code) => ({ code, name: frenchName(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, "fr"));
