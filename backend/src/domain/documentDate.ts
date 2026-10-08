// Date d'affichage d'un document (champ `date`), au format produit par
// l'éditeur (`today()` côté frontend) : « 08 oct. 2026 ». Le jour est celui
// d'Europe/Zurich, fuseau des marchés couverts (CH, FR).
const MONTHS = ["jan.", "fév.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

const PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Zurich",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

export function formatDocumentDate(date: Date): string {
  const parts = Object.fromEntries(PARTS.formatToParts(date).map((p) => [p.type, p.value]));
  return `${parts.day.padStart(2, "0")} ${MONTHS[Number(parts.month) - 1]} ${parts.year}`;
}
