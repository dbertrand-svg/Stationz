import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractJsonLdEvents } from '../src/html.ts';
import * as miles from '../src/collectors/milesrepublic.ts';
import * as turf from '../src/collectors/turfgames.ts';
import { RaceInputSchema, validateRaces } from '../src/schema.ts';

const fx = (n: string) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const now = new Date('2026-12-03T12:00:00Z');

describe('milesrepublic.parse', () => {
  const logs: string[] = [];
  const allRaces = miles.parse(fx('milesrepublic-listing.html'), { now, log: (m) => logs.push(m) });
  const races = allRaces;

  it('garde aussi les événements « date à confirmer » avec date_precision month', () => {
    expect(races).toHaveLength(10);
    expect(races.filter((r) => r.date_precision === 'day').map((r) => r.source_id)).toEqual(['15417', '17663', '17124']);
    expect(races.filter((r) => r.date_precision === 'month')).toHaveLength(7);
    expect(logs.filter((l) => l.includes('non confirmée'))).toHaveLength(0);
  });
  it('mappe les champs', () => {
    const races = allRaces.filter((r) => r.date_precision === 'day');
    expect(races[0]).toMatchObject({
      name: 'CHALLENGE HYROX SVS', race_type: 'hyrox_sim', start_date: '2027-01-23', end_date: '2027-01-24',
      city: 'Le Cannet-des-Maures', region: "Provence-Alpes-Côte d'Azur", country_code: 'FR',
      price_min: 40, price_max: 40, currency: 'EUR', source: 'milesrepublic', image_url: null,
      registration_url: 'https://fr.milesrepublic.com/event/challenge-hyrox-svs-15417',
    });
    expect(races[1]).toMatchObject({ city: 'Lacoste', start_date: '2027-04-03', end_date: null, price_min: 35 });
    expect(races[2]).toMatchObject({ city: 'Périgny', price_min: 85 });
  });
  it('produit des RaceInput valides', () => {
    for (const r of races) expect(RaceInputSchema.safeParse(r).success).toBe(true);
  });
  it('excludeTentative écarte les dates au mois', () => {
    const only = miles.parse(fx('milesrepublic-listing.html'), { now, excludeTentative: true, log: (m) => logs.push(m) });
    expect(only.map((r) => r.source_id)).toEqual(['15417', '17663', '17124']);
    expect(logs.filter((l) => l.includes('non confirmée'))).toHaveLength(7);
  });
  it('dates au mois : 1er du mois, date_precision month', () => {
    const all = races;
    expect(all.find((r) => r.source_id === '15373')).toMatchObject({
      start_date: '2027-02-01', date_precision: 'month', end_date: null, city: 'Villemur-sur-Tarn',
    });
    expect(all.find((r) => r.source_id === '15253')).toMatchObject({ price_min: null }); // « Non indiqué »
  });
  it('JSON-LD prioritaire quand présent', () => {
    const r = miles.parse(fx('milesrepublic-jsonld.html'), { now });
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({
      source_id: '99001', city: 'Lyon', venue: 'Gymnase Municipal', start_date: '2027-03-20', end_date: '2027-03-21',
      price_min: 49, price_max: 79,
    });
  });
  it('page vide => []', () => {
    expect(miles.parse('<html></html>', { now })).toEqual([]);
  });
});

describe('milesrepublic.parseDetail', () => {
  it('extrait formats et catégories', () => {
    expect(miles.parseDetail(fx('milesrepublic-detail.html'))).toEqual({
      formats: ['solo', 'duo'],
      categories: ['open', 'pro', 'doubles_mixed'],
      registration_status: 'unknown',
    });
  });
  it('mergeDetail', () => {
    const [r] = miles.parse(fx('milesrepublic-listing.html'), { now });
    const m = miles.mergeDetail(r!, { formats: ['solo'], categories: ['open'], registration_status: 'sold_out' });
    expect(m).toMatchObject({ formats: ['solo'], categories: ['open'], registration_status: 'sold_out' });
  });
});

describe('turfgames', () => {
  it('découvre les pages événement de la home', () => {
    expect(turf.discoverEventUrls(fx('turfgames-home.html'))).toEqual([
      'https://turfgames.com/pages/dubai-nov-2026',
      'https://turfgames.com/pages/london-winter-festival-2027',
    ]);
  });
  it('page Londres (fixture représentative) => 1 course', () => {
    const r = turf.parse(fx('turfgames-london.html'), { now });
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({
      source_id: 'london-winter-festival-2027', race_type: 'turf_games', city: 'London', country_code: 'GB',
      start_date: '2027-02-06', end_date: '2027-02-07', formats: ['relay'],
      registration_url: 'https://circle21.events/turf-london-winter-festival-2027',
    });
    expect(RaceInputSchema.safeParse(r[0]).success).toBe(true);
  });
  it('Dubaï (hors Europe) et page sans date => ignorés', () => {
    const logs: string[] = [];
    expect(turf.parse(fx('turfgames-dubai.html'), { now, log: (m) => logs.push(m) })).toEqual([]);
    expect(turf.parse(fx('turfgames-nodate.html'), { now, log: (m) => logs.push(m) })).toEqual([]);
    expect(logs.length).toBeGreaterThanOrEqual(2);
  });
});

describe('json-ld & schema', () => {
  it('ignore les blocs invalides', () => {
    expect(extractJsonLdEvents(fx('milesrepublic-jsonld.html'))).toHaveLength(1);
  });
  it('validateRaces rejette les données incohérentes', () => {
    const [ok] = miles.parse(fx('milesrepublic-listing.html'), { now });
    const bad = [{ ...ok!, end_date: '2020-01-01' }, { ...ok!, lat: 200 }, { ...ok!, extra: 1 }, ok];
    const bads: string[] = [];
    expect(validateRaces(bad, (_r, i) => bads.push(i))).toHaveLength(1);
    expect(bads).toHaveLength(3);
  });
});
