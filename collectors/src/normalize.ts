import { COUNTRIES, EU_CITIES, FR_DEPARTMENTS, FR_TOWNS, type City } from './geo-data.ts';
import type { RaceFormat, RaceInput, RaceType, RegistrationStatus } from './types.ts';

// ---------------------------------------------------------------------------
// Texte
// ---------------------------------------------------------------------------

/** minuscules, sans accents, ponctuation -> espaces. */
export function normalizeKey(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function cleanText(s: string): string {
  return s.replace(/[\s  ]+/g, ' ').trim();
}

function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

export interface ParsedDate {
  start: string; // YYYY-MM-DD (1er du mois si precision = 'month')
  end: string | null;
  precision: 'day' | 'month';
}

const MONTH_RE =
  '(?:janv|jan|fevr|feb|mars|mar|avr|apr|mai|may|juin|jun|juil|jul|aout|aug|sept|sep|oct|nov|dec)[a-z]*';
const WEEKDAYS = /\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/g;

function monthIndex(tok: string): number | null {
  const t = tok.toLowerCase();
  const table: [string, number][] = [
    ['janv', 1], ['jan', 1], ['fevr', 2], ['feb', 2], ['mar', 3], ['avr', 4], ['apr', 4], ['mai', 5],
    ['may', 5], ['juin', 6], ['jun', 6], ['juil', 7], ['jul', 7], ['aout', 8], ['aug', 8], ['sep', 9],
    ['oct', 10], ['nov', 11], ['dec', 12],
  ];
  for (const [p, n] of table) if (t.startsWith(p)) return n;
  return null;
}

const pad = (n: number) => String(n).padStart(2, '0');

function validDay(y: number, m: number, d: number): boolean {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function iso(y: number, m: number, d: number): string | null {
  return validDay(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
}

/** Année absente : prochaine occurrence >= `now`. */
function inferYear(m: number, d: number, now: Date): number {
  const y = now.getUTCFullYear();
  const candidate = Date.UTC(y, m - 1, d);
  const today = Date.UTC(y, now.getUTCMonth(), now.getUTCDate());
  return candidate >= today ? y : y + 1;
}

/**
 * Analyse un texte de date FR/EN : "23-24 janv. 2027", "3 avr. 2027", "31 Mar–5 Apr 2027",
 * "Friday 20 and Saturday 21 November 2026", "2027-02-03", "Date à confirmer, févr. 2027" (precision 'month').
 */
export function parseDateText(text: string, now: Date = new Date()): ParsedDate | null {
  const t = fold(text).replace(/\./g, ' ').replace(WEEKDAYS, ' ').replace(/\b(\d{1,2})(?:st|nd|rd|th|er)\b/g, '$1').replace(/\s+/g, ' ');

  // ISO
  const isoRange = t.match(/(\d{4})-(\d{2})-(\d{2})(?:\s*(?:\/|to|au|-|–)\s*(\d{4})-(\d{2})-(\d{2}))?/);
  if (isoRange) {
    const s = iso(+isoRange[1]!, +isoRange[2]!, +isoRange[3]!);
    const e = isoRange[4] ? iso(+isoRange[4], +isoRange[5]!, +isoRange[6]!) : null;
    if (s) return { start: s, end: e && e > s ? e : null, precision: 'day' };
  }

  const SEP = String.raw`\s*(?:-|–|—|au|to|and|et|&)\s*`;

  // 31 mar 2027 - 5 apr 2027  /  31 mar - 5 apr 2027
  const cross = t.match(
    new RegExp(String.raw`(\d{1,2})\s+(${MONTH_RE})(?:\s+(\d{4}))?${SEP}(\d{1,2})\s+(${MONTH_RE})\s+(\d{4})`),
  );
  if (cross) {
    const m1 = monthIndex(cross[2]!);
    const m2 = monthIndex(cross[5]!);
    if (m1 && m2) {
      const y2 = +cross[6]!;
      const y1 = cross[3] ? +cross[3] : m1 > m2 ? y2 - 1 : y2;
      const s = iso(y1, m1, +cross[1]!);
      const e = iso(y2, m2, +cross[4]!);
      if (s && e) return { start: s, end: e > s ? e : null, precision: 'day' };
    }
  }

  // 23-24 janv 2027 / 20 and 21 november 2026
  const range = t.match(new RegExp(String.raw`(\d{1,2})${SEP}(\d{1,2})\s+(${MONTH_RE})(?:\s+(\d{4}))?`));
  if (range) {
    const m = monthIndex(range[3]!);
    if (m) {
      const d1 = +range[1]!;
      const y = range[4] ? +range[4] : inferYear(m, d1, now);
      const s = iso(y, m, d1);
      const e = iso(y, m, +range[2]!);
      if (s) return { start: s, end: e && e > s ? e : null, precision: 'day' };
    }
  }

  // 3 avr 2027
  const single = t.match(new RegExp(String.raw`(\d{1,2})\s+(${MONTH_RE})(?:\s+(\d{4}))?`));
  if (single) {
    const m = monthIndex(single[2]!);
    if (m) {
      const d = +single[1]!;
      const y = single[3] ? +single[3] : inferYear(m, d, now);
      const s = iso(y, m, d);
      if (s) return { start: s, end: null, precision: 'day' };
    }
  }

  // "fevr 2027" (jour inconnu)
  const monthOnly = t.match(new RegExp(String.raw`(?<!\d\s*)(${MONTH_RE})\s+(\d{4})`));
  if (monthOnly) {
    const m = monthIndex(monthOnly[1]!);
    if (m) return { start: `${monthOnly[2]}-${pad(m)}-01`, end: null, precision: 'month' };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Prix
// ---------------------------------------------------------------------------

export interface Price {
  amount: number;
  currency: string;
}

const CURRENCY: Record<string, string> = {
  '€': 'EUR', eur: 'EUR', euro: 'EUR', euros: 'EUR', '£': 'GBP', gbp: 'GBP', $: 'USD', usd: 'USD', chf: 'CHF',
};

function toNumber(raw: string): number | null {
  let s = raw.replace(/[\s  ]/g, '');
  if (!s) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  const last = Math.max(lastDot, lastComma);
  if (last === -1) return Number(s);
  const decimals = s.length - last - 1;
  if (decimals === 3 && (lastDot === -1 || lastComma === -1)) {
    // "1.234" / "1,234" : séparateur de milliers
    s = s.replace(/[.,]/g, '');
  } else {
    s = s.slice(0, last).replace(/[.,]/g, '') + '.' + s.slice(last + 1);
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Extrait tous les montants accompagnés d'une devise : "€89", "89,00 €", "£45.00", "à partir de 40,00 €". */
export function parsePrices(text: string): Price[] {
  const out: Price[] = [];
  const re = /(?:(€|£|\$|chf|eur)\s*)?(\d[\d\s  .,]*\d|\d)\s*(€|£|\$|chf|eur(?:os?)?)?/giu;
  for (const m of text.matchAll(re)) {
    const cur = (m[1] ?? m[3])?.toLowerCase();
    if (!cur) continue;
    const currency = CURRENCY[cur];
    const amount = toNumber(m[2]!);
    if (currency && amount !== null && amount >= 0) out.push({ amount, currency });
  }
  return out;
}

export function parsePrice(text: string): Price | null {
  return parsePrices(text)[0] ?? null;
}

export function priceBounds(prices: Price[]): { price_min: number | null; price_max: number | null; currency: string } {
  if (prices.length === 0) return { price_min: null, price_max: null, currency: 'EUR' };
  const currency = prices[0]!.currency;
  const same = prices.filter((p) => p.currency === currency).map((p) => p.amount);
  return { price_min: Math.min(...same), price_max: Math.max(...same), currency };
}

// ---------------------------------------------------------------------------
// Pays, formats, catégories, type, statut
// ---------------------------------------------------------------------------

export function countryCode(input: string | null | undefined): string | null {
  if (!input) return null;
  const s = input.trim();
  if (/^[A-Z]{2}$/.test(s)) return s === 'UK' ? 'GB' : s;
  return COUNTRIES[normalizeKey(s)] ?? COUNTRIES[normalizeKey(s).replace(/ /g, '-')] ?? null;
}

export function mapFormats(...texts: string[]): RaceFormat[] {
  const t = fold(texts.join(' | '));
  const out: RaceFormat[] = [];
  if (/\b(solo|individuel\w*|individual|singles?)\b/.test(t)) out.push('solo');
  if (/\b(duo|doubles?|binomes?|pairs?)\b/.test(t)) out.push('duo');
  if (/\b(relais|relays?|team|teams|equipes?)\b/.test(t)) out.push('relay');
  return out;
}

export function mapCategories(...texts: string[]): string[] {
  const t = fold(texts.join(' | '));
  const out: string[] = [];
  if (/\bopen\b/.test(t)) out.push('open');
  if (/\b(pro|elite)\b/.test(t)) out.push('pro');
  if (/double\w*[^|]*(h\/f|f\/h|mixed|mixte)|(mixed|mixte)\s+double/.test(t)) out.push('doubles_mixed');
  if (/(mixed|mixte)\s+(relay|relais)|(relay|relais)\s+(mixed|mixte)/.test(t)) out.push('mixed_relay');
  if (/\b(youth|youngstars?|kids?|enfants?|jeunes?)\b/.test(t)) out.push('youth');
  if (/\b(adaptive|handisport|para)\b/.test(t)) out.push('adaptive');
  return out;
}

/**
 * Type de course d'après le nom. `official` = événement du propriétaire de la marque HYROX
 * (jamais vrai pour les agrégateurs : une "simulation" organisée par une salle est `hyrox_sim`).
 */
export function classifyRaceType(name: string, opts: { official?: boolean } = {}): RaceType {
  const t = fold(name);
  if (/\bdeka\b/.test(t)) return 'deka';
  if (/\batlas\s*race\b/.test(t)) return 'atlas';
  if (/\bturf\s*games?\b/.test(t)) return 'turf_games';
  if (/\bspartan\s*fit\b/.test(t)) return 'spartan_fit';
  if (/\bhyrox\b/.test(t)) return opts.official ? 'hyrox' : 'hyrox_sim';
  return 'other_fitness_race';
}

export function mapRegistrationStatus(text: string): RegistrationStatus {
  const t = fold(text);
  if (/\b(complet|sold out|epuise|plus de places)\b/.test(t)) return 'sold_out';
  if (/(inscriptions? (fermees?|closes?|cloturees?|terminees?)|registration closed)/.test(t)) return 'closed';
  if (/(bientot|ouverture prochaine|open soon|coming soon|opens? (on|in)|prochainement)/.test(t)) return 'soon';
  if (/(inscriptions? ouvertes?|registration open|buy tickets|s'inscrire maintenant)/.test(t)) return 'open';
  return 'unknown';
}

// ---------------------------------------------------------------------------
// Géocodage statique
// ---------------------------------------------------------------------------

export interface GeoHit {
  lat: number;
  lng: number;
  country_code: string;
  region: string | null;
  /** true si repli sur la préfecture du département (position approximative) */
  approx: boolean;
}

const ALIASES: Record<string, string> = {
  koln: 'cologne', munchen: 'munich', wien: 'vienna', milano: 'milan', ghent: 'gent', anvers: 'antwerp',
  antwerpen: 'antwerp', bruxelles: 'brussels', brussel: 'brussels', geneve: 'geneva', lisboa: 'lisbon',
  kobenhavn: 'copenhagen', warszawa: 'warsaw', praha: 'prague', roma: 'rome', torino: 'turin',
  sevilla: 'seville', basel: 'basel', bale: 'basel', zuerich: 'zurich', duesseldorf: 'dusseldorf',
  'saint sulpice': 'saint sulpice la pointe', 'st sulpice la pointe': 'saint sulpice la pointe',
  'paris 15e': 'paris', 'ville de paris': 'paris', 'londres': 'london', 'bale ville': 'basel',
  'cracovie': 'krakow', 'varsovie': 'warsaw', 'vienne': 'vienna', 'milan italie': 'milan',
};

const CITY_INDEX: Map<string, City> = new Map(
  [...EU_CITIES, ...FR_TOWNS].map((c) => [normalizeKey(c.name), c] as const),
);

export interface ParsedLocation {
  city: string;
  dept: string | null;
}

/** "Le Cannet-des-Maures (83)", "31840 Toulouse", "Borgo (2B)" -> { city, dept } */
export function parseLocation(raw: string): ParsedLocation {
  let s = cleanText(raw);
  let dept: string | null = null;
  const paren = s.match(/\s*\((\d{2}|2[ABab])\)\s*$/);
  if (paren) {
    dept = paren[1]!.toUpperCase();
    s = s.slice(0, paren.index).trim();
  }
  const postcode = s.match(/^(\d{5})\s+(.+)$/);
  if (postcode) {
    dept ??= postcode[1]!.startsWith('20') ? null : postcode[1]!.slice(0, 2);
    s = postcode[2]!;
  }
  s = s.replace(/\s+cedex(\s+\d+)?$/i, '');
  return { city: s, dept };
}

export function geocodeStatic(city: string, opts: { dept?: string | null; allowDeptFallback?: boolean } = {}): GeoHit | null {
  const { city: name, dept: parsedDept } = parseLocation(city);
  const dept = opts.dept ?? parsedDept;
  const key0 = normalizeKey(name);
  const key = ALIASES[key0] ?? key0;
  const hit = CITY_INDEX.get(key) ?? CITY_INDEX.get(key.replace(/^saint /, 'st ')) ?? null;
  if (hit) return { lat: hit.lat, lng: hit.lng, country_code: hit.cc, region: hit.region ?? null, approx: false };
  if (dept && (opts.allowDeptFallback ?? true)) {
    const d = FR_DEPARTMENTS.get(dept);
    if (d) return { lat: d.lat, lng: d.lng, country_code: 'FR', region: d.region ?? null, approx: true };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Repli Nominatim (désactivé par défaut)
// Politique d'usage OSM : 1 requête/s max, User-Agent identifiant, pas de géocodage massif -> cache.
// https://operations.osmfoundation.org/policies/nominatim/
// ---------------------------------------------------------------------------

export type Geocoder = (city: string, hint?: { cc?: string | null }) => Promise<GeoHit | null>;

export interface NominatimOptions {
  enabled?: boolean;
  userAgent: string;
  minIntervalMs?: number;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export function createNominatimGeocoder(opts: NominatimOptions): Geocoder {
  const enabled = opts.enabled ?? false;
  const interval = Math.max(opts.minIntervalMs ?? 1100, 1000);
  const doFetch = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const base = opts.baseUrl ?? 'https://nominatim.openstreetmap.org/search';
  const cache = new Map<string, GeoHit | null>();
  let last = 0;

  return async (city, hint) => {
    if (!enabled) return null;
    const q = parseLocation(city).city;
    const cacheKey = `${normalizeKey(q)}|${hint?.cc ?? ''}`;
    if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;

    const wait = last + interval - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();

    const url = new URL(base);
    url.searchParams.set('q', q);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', '1');
    url.searchParams.set('addressdetails', '1');
    if (hint?.cc) url.searchParams.set('countrycodes', hint.cc.toLowerCase());
    let hit: GeoHit | null = null;
    try {
      const res = await doFetch(url, { headers: { 'User-Agent': opts.userAgent, Accept: 'application/json' } });
      if (res.ok) {
        const data = (await res.json()) as Array<{ lat: string; lon: string; address?: { country_code?: string; state?: string } }>;
        const first = data[0];
        if (first?.address?.country_code) {
          hit = {
            lat: Number(first.lat),
            lng: Number(first.lon),
            country_code: first.address.country_code.toUpperCase(),
            region: first.address.state ?? null,
            approx: false,
          };
        }
      }
    } catch {
      hit = null;
    }
    cache.set(cacheKey, hit);
    return hit;
  };
}

/** Première ville connue (la plus longue) citée dans un texte libre ou un slug d'URL. */
export function findKnownCity(text: string): string | null {
  const hay = ` ${normalizeKey(text)} `;
  let best: string | null = null;
  const keys = [...CITY_INDEX.keys(), ...Object.keys(ALIASES)];
  for (const k of keys) {
    if (hay.includes(` ${k} `) && (!best || k.length > best.length)) best = k;
  }
  if (!best) return null;
  return CITY_INDEX.get(ALIASES[best] ?? best)?.name ?? null;
}

/** Statique d'abord, puis Nominatim si activé, puis repli département. */
export async function geocode(
  city: string,
  opts: { dept?: string | null; cc?: string | null; nominatim?: Geocoder } = {},
): Promise<GeoHit | null> {
  const exact = geocodeStatic(city, { dept: opts.dept, allowDeptFallback: false });
  if (exact) return exact;
  const viaOsm = opts.nominatim ? await opts.nominatim(city, { cc: opts.cc ?? (opts.dept ? 'FR' : null) }) : null;
  if (viaOsm) return viaOsm;
  return geocodeStatic(city, { dept: opts.dept, allowDeptFallback: true });
}

// ---------------------------------------------------------------------------
// Candidat -> RaceInput
// ---------------------------------------------------------------------------

/** RaceInput sans position : produit par les collecteurs avant géocodage. */
export type RaceCandidate = Omit<RaceInput, 'lat' | 'lng' | 'region' | 'country_code'> & {
  /** libellé de localisation brut (ville, éventuellement "(83)") */
  location: string;
  country_hint?: string | null;
};

export function finalizeCandidate(c: RaceCandidate, geo: GeoHit | null): RaceInput | null {
  if (!geo) return null;
  const { location: _l, country_hint: _c, ...rest } = c;
  return { ...rest, city: parseLocation(c.city).city, lat: geo.lat, lng: geo.lng, region: geo.region, country_code: geo.country_code };
}

export function candidatesToInputs(cands: RaceCandidate[], log: (msg: string) => void = () => {}): RaceInput[] {
  const out: RaceInput[] = [];
  for (const c of cands) {
    const geo = geocodeStatic(c.location);
    const r = finalizeCandidate(c, geo);
    if (r) out.push(r);
    else log(`géocodage impossible : "${c.location}" (${c.name}) — ajouter la ville à geo-data.ts ou activer NOMINATIM_ENABLED=1`);
  }
  return out;
}

export async function candidatesToInputsAsync(
  cands: RaceCandidate[],
  nominatim: Geocoder | undefined,
  log: (msg: string) => void = () => {},
): Promise<RaceInput[]> {
  const out: RaceInput[] = [];
  for (const c of cands) {
    const geo = await geocode(c.location, { cc: c.country_hint ?? null, nominatim });
    const r = finalizeCandidate(c, geo);
    if (r) out.push(r);
    else log(`géocodage impossible : "${c.location}" (${c.name})`);
  }
  return out;
}
