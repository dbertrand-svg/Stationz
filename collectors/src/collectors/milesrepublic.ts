// Miles Republic (plateforme d'inscription) — rubrique « Course hybride & Hyrox » (France).
// Statut : INCERTAIN (cf. SOURCES.md) — robots.txt autorise /event et la liste, CGU non vérifiables
// (page /terms-of-use interdite par robots.txt). Collecte douce : 1 page de liste + 1 requête / fiche, 2 s d'écart.
import * as cheerio from 'cheerio';
import { extractJsonLdEvents, textSegments } from '../html.ts';
import { HttpClient } from '../http.ts';
import {
  candidatesToInputs,
  candidatesToInputsAsync,
  classifyRaceType,
  cleanText,
  countryCode,
  createNominatimGeocoder,
  mapCategories,
  mapFormats,
  mapRegistrationStatus,
  parseDateText,
  parsePrices,
  priceBounds,
  type RaceCandidate,
} from '../normalize.ts';
import type { Collector, RaceInput } from '../types.ts';
import { USER_AGENT } from '../http.ts';

export const NAME = 'milesrepublic';
export const BASE_URL = 'https://fr.milesrepublic.com';
export const LISTING_URLS = (process.env.MILES_LISTING_URLS?.split(',').map((s) => s.trim()).filter(Boolean)) ?? [
  `${BASE_URL}/course-hybride-&-hyrox`,
];

export interface ParseOptions {
  now?: Date;
  /** Écarter les événements dont seul le mois est connu (« date à confirmer »). Faux par défaut : ils sont gardés avec date_precision 'month'. */
  excludeTentative?: boolean;
  log?: (msg: string) => void;
}

const EVENT_HREF = /\/event\/([a-z0-9-]+?)-(\d+)\/?$/i;
const PRICE_SEG = /(€|eur)/i;
const DEPT_SEG = /\((?:\d{2}|2[AB])\)\s*$/i;
const TBC = /date\s+[aà]\s+confirmer/i;

interface Card {
  href: string;
  id: string;
  segments: string[];
}

function listingCards(html: string): Card[] {
  const $ = cheerio.load(html);
  const byHref = new Map<string, string[]>();
  $('a[href*="/event/"]').each((_, a) => {
    const href = $(a).attr('href');
    if (!href) return;
    const abs = new URL(href, BASE_URL);
    if (!EVENT_HREF.test(abs.pathname)) return;
    const key = abs.origin + abs.pathname.replace(/\/$/, '');
    const seg = textSegments($, $(a));
    const heading = cleanText($(a).find('h1,h2,h3,h4').first().text());
    if (heading) seg.unshift(heading);
    const prev = byHref.get(key) ?? [];
    for (const s of seg) if (!prev.includes(s)) prev.push(s);
    byHref.set(key, prev);
  });
  return [...byHref].map(([href, segments]) => ({ href, id: EVENT_HREF.exec(new URL(href).pathname)![2]!, segments }));
}

function cardToCandidate(card: Card, opts: ParseOptions): RaceCandidate | null {
  const { segments } = card;
  const now = opts.now ?? new Date();
  const log = opts.log ?? (() => {});
  const dateSeg = segments.find((s) => TBC.test(s) || parseDateText(s, now) !== null) ?? '';
  const name = segments.find((s) => s !== dateSeg && !PRICE_SEG.test(s) && !DEPT_SEG.test(s));
  const locSeg = segments.find((s) => DEPT_SEG.test(s)) ??
    segments.find((s) => s !== name && s !== dateSeg && !PRICE_SEG.test(s));
  if (!name || !locSeg) {
    log(`carte incomplète ignorée : ${card.href}`);
    return null;
  }
  const date = parseDateText(dateSeg, now);
  if (!date) {
    log(`date illisible, ignoré : ${name} (${dateSeg || 'aucune'})`);
    return null;
  }
  if (date.precision === 'month' && opts.excludeTentative) {
    log(`date non confirmée (${dateSeg}), ignoré : ${name}`);
    return null;
  }
  const prices = parsePrices(segments.filter((s) => PRICE_SEG.test(s)).join(' '));
  const { price_min, price_max, currency } = priceBounds(prices);
  return {
    source_id: card.id,
    name,
    race_type: classifyRaceType(name, { official: false }),
    organizer: null,
    start_date: date.start,
    date_precision: date.precision,
    end_date: date.end,
    venue: null,
    city: locSeg,
    location: locSeg,
    country_hint: 'FR',
    formats: [],
    categories: [],
    price_min,
    price_max,
    currency,
    registration_url: card.href,
    registration_status: 'unknown',
    image_url: null, // jamais de photo copiée depuis un site organisateur / plateforme
    description_fr: null,
    description_en: null,
    source: NAME,
    source_url: card.href,
  };
}

function jsonLdCandidates(html: string, opts: ParseOptions): RaceCandidate[] {
  const out: RaceCandidate[] = [];
  for (const ev of extractJsonLdEvents(html)) {
    if (!ev.name || !ev.startDate || !ev.city || !ev.url) continue;
    const idMatch = EVENT_HREF.exec(new URL(ev.url, BASE_URL).pathname);
    if (!idMatch) continue;
    const start = parseDateText(ev.startDate.slice(0, 10), opts.now);
    if (!start) continue;
    const end = ev.endDate ? parseDateText(ev.endDate.slice(0, 10), opts.now) : null;
    const url = new URL(ev.url, BASE_URL).href;
    out.push({
      source_id: idMatch[2]!,
      name: ev.name,
      race_type: classifyRaceType(ev.name),
      organizer: null,
      start_date: start.start,
      date_precision: start.precision,
      end_date: end && end.start > start.start ? end.start : null,
      venue: ev.venue ?? null,
      city: ev.city,
      location: ev.city,
      country_hint: countryCode(ev.country) ?? 'FR',
      formats: [],
      categories: [],
      price_min: ev.priceMin ?? null,
      price_max: ev.priceMax ?? null,
      currency: ev.currency ?? 'EUR',
      registration_url: url,
      registration_status: 'unknown',
      image_url: null,
      description_fr: null,
      description_en: null,
      source: NAME,
      source_url: url,
    });
  }
  return out;
}

export function extractCandidates(raw: string, opts: ParseOptions = {}): RaceCandidate[] {
  const ld = jsonLdCandidates(raw, opts);
  if (ld.length > 0) return ld;
  return listingCards(raw)
    .map((c) => cardToCandidate(c, opts))
    .filter((c): c is RaceCandidate => c !== null);
}

/** PURE : page de liste (ou fiche) HTML -> courses. Les événements « date à confirmer + mois » sont gardés (date_precision 'month', 1er du mois). */
export function parse(raw: string, opts: ParseOptions = {}): RaceInput[] {
  return candidatesToInputs(extractCandidates(raw, opts), opts.log);
}

export interface DetailInfo {
  formats: RaceInput['formats'];
  categories: string[];
  registration_status: RaceInput['registration_status'];
}

/** PURE : fiche événement -> formats / catégories (lignes « Solo Homme PRO », « Double H/F - OPEN »…) et statut. */
export function parseDetail(raw: string): DetailInfo {
  const $ = cheerio.load(raw);
  const segs = textSegments($, $('body'));
  const raceLines = segs.filter((s) => /^(solo|double|duo|relais|relay|team|[ée]quipe)\b/i.test(s) && s.length < 60);
  const flags = segs.filter((s) => s.length < 40 && /^(complet|sold out|[ée]puis[ée]|inscriptions? .*)$/i.test(s));
  return {
    formats: mapFormats(...raceLines),
    categories: mapCategories(...raceLines),
    registration_status: mapRegistrationStatus(flags.join(' | ')),
  };
}

export function mergeDetail(race: RaceInput, d: DetailInfo): RaceInput {
  return {
    ...race,
    formats: d.formats.length ? d.formats : race.formats,
    categories: d.categories.length ? d.categories : race.categories,
    registration_status: d.registration_status !== 'unknown' ? d.registration_status : race.registration_status,
  };
}

export const collector: Collector = {
  name: NAME,
  parse,
  async collect(): Promise<RaceInput[]> {
    const log = (m: string) => console.warn(`[${NAME}] ${m}`);
    const http = new HttpClient({ log });
    const nominatim = createNominatimGeocoder({
      enabled: process.env.NOMINATIM_ENABLED === '1',
      userAgent: USER_AGENT,
    });
    const byId = new Map<string, RaceCandidate>();
    for (const url of LISTING_URLS) {
      const html = await http.getText(url);
      for (const c of extractCandidates(html, { log, excludeTentative: process.env.EXCLUDE_TENTATIVE_DATES === '1' })) {
        byId.set(c.source_id, c);
      }
    }
    const races = await candidatesToInputsAsync([...byId.values()], nominatim, log);

    const maxDetail = Number(process.env.MILES_MAX_DETAIL ?? 150);
    let fetched = 0;
    for (let i = 0; i < races.length && fetched < maxDetail; i++) {
      const race = races[i]!;
      try {
        const info = parseDetail(await http.getText(race.source_url!));
        races[i] = mergeDetail(race, info);
      } catch (e) {
        log(`fiche ${race.source_url} non enrichie : ${(e as Error).message}`);
      }
      fetched++;
    }
    return races;
  },
};
