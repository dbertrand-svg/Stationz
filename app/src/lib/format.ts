import type { Race } from '@/types/race';

function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function todayISO(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function isValidISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseISODate(s);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function formatDateRange(start: string, end: string | null, locale: string): string {
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };
  const fmt = new Intl.DateTimeFormat(locale, opts);
  const s = fmt.format(parseISODate(start));
  if (!end || end === start) return s;
  return `${s} – ${fmt.format(parseISODate(end))}`;
}

/** « Mars 2027 » / « March 2027 » (première lettre en capitale). */
export function formatMonthYear(iso: string, locale: string): string {
  const s = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parseISODate(iso));
  return s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);
}

/**
 * Date affichée d'une course : plage de jours, ou « Mars 2027 (date à confirmer) » si seul le mois est connu.
 * `tbc` reçoit le mois formaté et renvoie le texte localisé (clé i18n `common.dateTbc`).
 */
export function formatRaceDate(
  race: Pick<Race, 'start_date' | 'end_date' | 'date_precision'>,
  locale: string,
  tbc: (month: string) => string,
): string {
  if (race.date_precision === 'month') return tbc(formatMonthYear(race.start_date, locale));
  return formatDateRange(race.start_date, race.end_date, locale);
}

export function formatShortDate(iso: string, locale: string): { day: string; month: string } {
  const d = parseISODate(iso);
  return {
    day: new Intl.DateTimeFormat(locale, { day: 'numeric', timeZone: 'UTC' }).format(d),
    month: new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(d),
  };
}

function money(n: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${n} ${currency}`;
  }
}

/** Renvoie null si aucun prix connu. */
export function formatPriceRange(race: Pick<Race, 'price_min' | 'price_max' | 'currency'>, locale: string): string | null {
  const { price_min: min, price_max: max, currency } = race;
  if (min == null && max == null) return null;
  if (min != null && max != null && min !== max) return `${money(min, currency, locale)} – ${money(max, currency, locale)}`;
  return money((min ?? max) as number, currency, locale);
}

export function descriptionFor(race: Race, lang: string): string | null {
  return lang.startsWith('fr')
    ? race.description_fr ?? race.description_en
    : race.description_en ?? race.description_fr;
}
