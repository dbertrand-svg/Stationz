// Turf Games — pages événement turfgames.com/pages/<ville>-<mois>-<année> (Shopify).
// Statut : INCERTAIN (cf. SOURCES.md) — robots.txt autorise /pages/, CGU sans clause anti-extraction,
// mais les dates/tarifs sont souvent absents (billetterie externe circle21.events, non collectée).
// Les pages sans date précise ou hors Europe sont ignorées.
import * as cheerio from 'cheerio';
import { textSegments } from '../html.ts';
import { HttpClient, USER_AGENT } from '../http.ts';
import {
  candidatesToInputs,
  candidatesToInputsAsync,
  cleanText,
  createNominatimGeocoder,
  findKnownCity,
  mapFormats,
  parseDateText,
  type RaceCandidate,
} from '../normalize.ts';
import type { Collector, RaceInput } from '../types.ts';

export const NAME = 'turfgames';
export const BASE_URL = 'https://turfgames.com';

export interface ParseOptions {
  now?: Date;
  log?: (msg: string) => void;
}

/** PURE : liens vers pages événement depuis la page d'accueil. */
export function discoverEventUrls(html: string): string[] {
  const $ = cheerio.load(html);
  const urls = new Set<string>();
  $('a[href]').each((_, a) => {
    const href = $(a).attr('href');
    if (!href) return;
    let u: URL;
    try {
      u = new URL(href, BASE_URL);
    } catch {
      return;
    }
    if (!/(^|\.)turfgames\.com$/.test(u.hostname)) return;
    if (/^\/pages\/[a-z0-9-]+-(?:20\d\d)$/i.test(u.pathname)) urls.add(`${BASE_URL}${u.pathname}`);
  });
  return [...urls];
}

export function extractCandidates(raw: string, opts: ParseOptions = {}): RaceCandidate[] {
  const log = opts.log ?? (() => {});
  const $ = cheerio.load(raw);
  const canonical = $('link[rel="canonical"]').attr('href') ?? $('meta[property="og:url"]').attr('content') ?? '';
  const slug = /\/pages\/([a-z0-9-]+)\/?$/i.exec(canonical)?.[1];
  if (!slug) {
    log('page sans URL canonique /pages/<slug> : ignorée');
    return [];
  }
  const url = `${BASE_URL}/pages/${slug}`;
  const segs = textSegments($, $('main').length ? $('main') : $('body'));
  const dateSeg = segs.find((s) => {
    const d = parseDateText(s, opts.now);
    return d?.precision === 'day';
  });
  const date = dateSeg ? parseDateText(dateSeg, opts.now) : null;
  if (!date) {
    log(`pas de date précise : ${url}`);
    return [];
  }
  const title = cleanText($('meta[property="og:title"]').attr('content') ?? $('title').text() ?? slug);
  const city = findKnownCity(`${slug} ${title}`);
  if (!city) {
    log(`ville européenne inconnue : ${url} (${title})`);
    return [];
  }
  const ticket = $('a[href*="circle21.events"]').first().attr('href') ?? null;
  const name = /turf/i.test(title) ? title.replace(/\s*[|–-]\s*Turf Games\s*$/i, '') : `Turf Games ${title}`;
  const body = segs.join(' | ');
  return [
    {
      source_id: slug,
      name,
      race_type: 'turf_games',
      organizer: 'Turf Games',
      start_date: date.start,
      date_precision: date.precision,
      end_date: date.end,
      venue: null,
      city,
      location: city,
      country_hint: null,
      formats: mapFormats(/team of \d+/i.test(body) ? 'team' : ''),
      categories: [],
      price_min: null,
      price_max: null,
      currency: 'EUR',
      registration_url: ticket,
      registration_status: 'unknown',
      image_url: null,
      description_fr: null,
      description_en: null,
      source: NAME,
      source_url: url,
    },
  ];
}

/** PURE : page événement HTML -> 0 ou 1 course. */
export function parse(raw: string, opts: ParseOptions = {}): RaceInput[] {
  return candidatesToInputs(extractCandidates(raw, opts), opts.log);
}

export const collector: Collector = {
  name: NAME,
  parse,
  async collect(): Promise<RaceInput[]> {
    const log = (m: string) => console.warn(`[${NAME}] ${m}`);
    const http = new HttpClient({ log });
    const nominatim = createNominatimGeocoder({ enabled: process.env.NOMINATIM_ENABLED === '1', userAgent: USER_AGENT });
    const home = await http.getText(`${BASE_URL}/`);
    const cands: RaceCandidate[] = [];
    for (const url of discoverEventUrls(home).slice(0, 30)) {
      try {
        cands.push(...extractCandidates(await http.getText(url), { log }));
      } catch (e) {
        log(`${url} : ${(e as Error).message}`);
      }
    }
    return candidatesToInputsAsync(cands, nominatim, log);
  },
};
