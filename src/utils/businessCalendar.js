// Calendrier métier côté navigateur, miroir léger de
// backend/src/domain/calendar.ts. Une date de document, une échéance ou une
// fin de validité est un JOUR en heure suisse (Europe/Zurich), quel que soit
// le fuseau du navigateur : un utilisateur en déplacement voit les mêmes
// dates que son client. Le serveur reste la source de vérité ; ces fonctions
// servent à l'affichage et aux aperçus.

const ZONED = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit",
});

const pad = (value, size = 2) => String(value).padStart(size, "0");
const toDay = (date) => `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

function split(day) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ""));
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

// Jour suisse d'un instant, au format « AAAA-MM-JJ ».
export function businessDay(instant = new Date()) {
  const parts = Object.fromEntries(ZONED.formatToParts(instant).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function addDays(day, days) {
  const parts = split(day);
  if (!parts) return day;
  return toDay(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days)));
}

// Mois calendaires, borné à la fin du mois (31 janvier + 1 mois = 28 février).
export function addMonths(day, months) {
  const parts = split(day);
  if (!parts) return day;
  const first = new Date(Date.UTC(parts[0], parts[1] - 1 + months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return toDay(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(parts[2], lastDay))));
}

// Date locale à minuit pour un jour : sert aux écarts en jours et à la mise
// en forme, sans jamais repasser par le fuseau du navigateur.
export function dayToDate(day) {
  const parts = split(day);
  return parts ? new Date(parts[0], parts[1] - 1, parts[2]) : null;
}

// « 15/12/2026 ».
export function formatDayFr(day) {
  const parts = split(day);
  return parts ? `${pad(parts[2])}/${pad(parts[1])}/${parts[0]}` : "—";
}
