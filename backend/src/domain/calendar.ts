// Calendrier métier d'OtaBill. Une date de document, une échéance, une fin de
// validité ou l'année d'un numéro sont des JOURS, comptés en heure suisse
// (Europe/Zurich, fuseau des marchés couverts : Suisse et France), jamais dans
// le fuseau du serveur ni dans celui du navigateur (audit de décembre 2026,
// MET-11, MET-15, FE-06).

export const BUSINESS_TIME_ZONE = "Europe/Zurich";

// Jour calendaire au format ISO « AAAA-MM-JJ ».
export type DateOnly = string;

const ZONED = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE,
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
  hourCycle: "h23",
});

function zonedParts(instant: Date) {
  const parts = Object.fromEntries(ZONED.formatToParts(instant).map((part) => [part.type, part.value]));
  return {
    year: Number(parts.year), month: Number(parts.month), day: Number(parts.day),
    hour: Number(parts.hour), minute: Number(parts.minute), second: Number(parts.second),
  };
}

const pad = (value: number, size = 2) => String(value).padStart(size, "0");

function toDateOnly(year: number, month: number, day: number): DateOnly {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

function split(day: DateOnly): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) throw new RangeError(`Jour invalide : ${day}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function isRealDay(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// Jour suisse d'un instant : le 31 décembre à 23 h 30 UTC est déjà le
// 1er janvier en Suisse.
export function businessDay(instant: Date): DateOnly {
  const parts = zonedParts(instant);
  return toDateOnly(parts.year, parts.month, parts.day);
}

export function businessYear(instant: Date): number {
  return zonedParts(instant).year;
}

export function addDays(day: DateOnly, days: number): DateOnly {
  const [year, month, dayOfMonth] = split(day);
  const date = new Date(Date.UTC(year, month - 1, dayOfMonth + days));
  return toDateOnly(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

// Mois calendaires, borné à la fin du mois : 31 janvier + 1 mois = 28 ou
// 29 février.
export function addMonths(day: DateOnly, months: number): DateOnly {
  const [year, month, dayOfMonth] = split(day);
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return toDateOnly(first.getUTCFullYear(), first.getUTCMonth() + 1, Math.min(dayOfMonth, lastDay));
}

export function daysBetween(from: DateOnly, to: DateOnly): number {
  const [fy, fm, fd] = split(from);
  const [ty, tm, td] = split(to);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

// Instant UTC d'une heure murale suisse. Deux passes couvrent les jours de
// changement d'heure.
function zonedInstant(day: DateOnly, hour: number, minute: number, second: number, ms: number): Date {
  const [year, month, dayOfMonth] = split(day);
  const wall = Date.UTC(year, month - 1, dayOfMonth, hour, minute, second, ms);
  const offsetAt = (instant: number) => {
    const parts = zonedParts(new Date(instant));
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(instant / 1000) * 1000;
  };
  let instant = wall - offsetAt(wall);
  instant = wall - offsetAt(instant);
  return new Date(instant);
}

// Premier instant du jour suisse. « En retard » = échéance antérieure au
// début d'aujourd'hui.
export function startOfBusinessDay(day: DateOnly): Date {
  return zonedInstant(day, 0, 0, 0, 0);
}

// Dernier instant du jour suisse : une échéance au jour J n'est dépassée
// que le lendemain, jamais en cours de journée.
export function endOfBusinessDay(day: DateOnly): Date {
  return zonedInstant(day, 23, 59, 59, 999);
}

// Midi suisse : instant de référence d'un jour choisi (date d'un devis).
// Reste le même jour dans tous les fuseaux d'Europe.
export function middayOf(day: DateOnly): Date {
  return zonedInstant(day, 12, 0, 0, 0);
}

const MONTH_NAMES: Record<string, number> = {
  jan: 1, janv: 1, janvier: 1, fev: 2, fevr: 2, fevrier: 2, mar: 3, mars: 3, avr: 4, avril: 4, mai: 5,
  juin: 6, juil: 7, juillet: 7, aou: 8, aout: 8, sep: 9, sept: 9, septembre: 9, oct: 10, octobre: 10,
  nov: 11, novembre: 11, dec: 12, decembre: 12,
};

const normalizeMonth = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\./g, "");

// Lit les écritures de date rencontrées dans les données : jour ISO, instant
// ISO (ramené au jour suisse), « 15/12/2026 », « 15.12.2026 » et
// « 15 déc. 2026 ». Renvoie null pour tout le reste.
export function parseDateOnly(value: string | Date | null | undefined): DateOnly | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? businessDay(value) : null;
  const text = String(value).trim();
  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (match) return isRealDay(Number(match[1]), Number(match[2]), Number(match[3])) ? text : null;
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) {
    const instant = new Date(text);
    return Number.isFinite(instant.getTime()) ? businessDay(instant) : null;
  }
  match = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(text);
  if (match) {
    const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
    return isRealDay(year, month, day) ? toDateOnly(year, month, day) : null;
  }
  match = /^(\d{1,2})\s+([^\s\d]+)\s+(\d{4})$/.exec(text);
  if (match) {
    const month = MONTH_NAMES[normalizeMonth(match[2])];
    const [day, year] = [Number(match[1]), Number(match[3])];
    return month && isRealDay(year, month, day) ? toDateOnly(year, month, day) : null;
  }
  return null;
}

// Écriture courte pour les messages : « 15.12.2026 ».
export function formatDay(day: DateOnly): string {
  const [year, month, dayOfMonth] = split(day);
  return `${pad(dayOfMonth)}.${pad(month)}.${year}`;
}
