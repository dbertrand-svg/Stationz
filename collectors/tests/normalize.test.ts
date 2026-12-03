import { describe, expect, it } from 'vitest';
import {
  classifyRaceType, countryCode, createNominatimGeocoder, findKnownCity, geocode, geocodeStatic, mapCategories,
  mapFormats, mapRegistrationStatus, parseDateText, parseLocation, parsePrice, parsePrices, priceBounds,
} from '../src/normalize.ts';

const now = new Date('2026-12-03T12:00:00Z');

describe('parseDateText', () => {
  it.each([
    ['23 - 24 janvier 2027', '2027-01-23', '2027-01-24'],
    ['23-24 janv. 2027', '2027-01-23', '2027-01-24'],
    ['3 avril 2027', '2027-04-03', null],
    ['3 avr. 2027', '2027-04-03', null],
    ['31 Mar–5 Apr 2027', '2027-03-31', '2027-04-05'],
    ['Friday 20 and Saturday 21 November 2026', '2026-11-20', '2026-11-21'],
    ['2–6 Dec 2026', '2026-12-02', '2026-12-06'],
    ['30 déc. 2026 - 2 janv. 2027', '2026-12-30', '2027-01-02'],
    ['2027-02-03', '2027-02-03', null],
    ['1er mai 2027', '2027-05-01', null],
  ])('%s', (text, start, end) => {
    expect(parseDateText(text, now)).toMatchObject({ start, end, precision: 'day' });
  });
  it('infère l\'année suivante si le jour est passé', () => {
    expect(parseDateText('10 mars', now)?.start).toBe('2027-03-10');
    expect(parseDateText('10 déc', now)?.start).toBe('2026-12-10');
  });
  it('mois seul => precision month', () => {
    expect(parseDateText('Date à confirmer février 2027', now)).toEqual({ start: '2027-02-01', end: null, precision: 'month' });
  });
  it('rejette le texte sans date et les dates impossibles', () => {
    expect(parseDateText('Hyrox by ADN', now)).toBeNull();
    expect(parseDateText('31 février 2027', now)).toBeNull();
  });
});

describe('prix', () => {
  it.each([
    ['€89', 89, 'EUR'],
    ['89,00 €', 89, 'EUR'],
    ['À partir de 44,50 €', 44.5, 'EUR'],
    ['£45.00', 45, 'GBP'],
    ['1 234,50 €', 1234.5, 'EUR'],
    ['1.234 €', 1234, 'EUR'],
    ['CHF 120', 120, 'CHF'],
    ['72 EUR', 72, 'EUR'],
  ])('%s', (text, amount, currency) => {
    expect(parsePrice(text)).toEqual({ amount, currency });
  });
  it('ignore les nombres sans devise', () => {
    expect(parsePrice('258 participants')).toBeNull();
  });
  it('bornes', () => {
    expect(priceBounds(parsePrices('Solo €89 – Duo €129'))).toEqual({ price_min: 89, price_max: 129, currency: 'EUR' });
    expect(priceBounds([])).toEqual({ price_min: null, price_max: null, currency: 'EUR' });
  });
});

describe('mappings', () => {
  it('formats', () => {
    expect(mapFormats('Solo Homme PRO', 'Double H/F - OPEN')).toEqual(['solo', 'duo']);
    expect(mapFormats('Relais mixte', 'Individuel')).toEqual(['solo', 'relay']);
    expect(mapFormats('Team of 6')).toEqual(['relay']);
  });
  it('catégories', () => {
    expect(mapCategories('Solo Homme PRO', 'Double H/F - OPEN')).toEqual(['open', 'pro', 'doubles_mixed']);
    expect(mapCategories('Youngstars')).toEqual(['youth']);
  });
  it('type de course', () => {
    expect(classifyRaceType('HYROX Race Simulation Val\'Aïgo')).toBe('hyrox_sim');
    expect(classifyRaceType('HYROX Toulouse', { official: true })).toBe('hyrox');
    expect(classifyRaceType('2027 DEKA FIT')).toBe('deka');
    expect(classifyRaceType('Turf Games London')).toBe('turf_games');
    expect(classifyRaceType('Atlas Race Paris')).toBe('atlas');
    expect(classifyRaceType('Grind Series')).toBe('other_fitness_race');
  });
  it('pays', () => {
    expect(countryCode('France')).toBe('FR');
    expect(countryCode('United Kingdom')).toBe('GB');
    expect(countryCode('UK')).toBe('GB');
    expect(countryCode('DE')).toBe('DE');
    expect(countryCode('Atlantide')).toBeNull();
  });
  it('statut', () => {
    expect(mapRegistrationStatus('Complet')).toBe('sold_out');
    expect(mapRegistrationStatus('Inscriptions fermées')).toBe('closed');
    expect(mapRegistrationStatus('Ouverture prochainement')).toBe('soon');
    expect(mapRegistrationStatus('rien')).toBe('unknown');
  });
});

describe('géocodage', () => {
  it('parseLocation', () => {
    expect(parseLocation('Le Cannet-des-Maures (83)')).toEqual({ city: 'Le Cannet-des-Maures', dept: '83' });
    expect(parseLocation('Borgo (2B)')).toEqual({ city: 'Borgo', dept: '2B' });
    expect(parseLocation('31840 Toulouse')).toEqual({ city: 'Toulouse', dept: '31' });
  });
  it('ville connue, accents et alias', () => {
    expect(geocodeStatic('Périgny (17)')).toMatchObject({ country_code: 'FR', approx: false });
    expect(geocodeStatic('Köln')).toMatchObject({ country_code: 'DE' });
    expect(geocodeStatic('Kraków')).toMatchObject({ country_code: 'PL' });
    expect(geocodeStatic('Londres')).toMatchObject({ country_code: 'GB' });
  });
  it('repli département (approximatif) et échec', () => {
    expect(geocodeStatic('Trifouillis-les-Oies (81)')).toMatchObject({ approx: true, region: 'Occitanie', country_code: 'FR' });
    expect(geocodeStatic('Trifouillis-les-Oies (81)', { allowDeptFallback: false })).toBeNull();
    expect(geocodeStatic('Dubai')).toBeNull();
  });
  it('findKnownCity dans un slug', () => {
    expect(findKnownCity('london-winter-festival-2027')).toBe('London');
    expect(findKnownCity('dubai-nov-2026')).toBeNull();
  });
  it('Nominatim : désactivé par défaut, 1 req/s, User-Agent, cache', async () => {
    const calls: { url: string; ua: string }[] = [];
    const fakeFetch = (async (url: URL, init: RequestInit) => {
      calls.push({ url: String(url), ua: (init.headers as Record<string, string>)['User-Agent']! });
      return new Response(JSON.stringify([{ lat: '1.5', lon: '2.5', address: { country_code: 'fr', state: 'Occitanie' } }]), { status: 200 });
    }) as unknown as typeof fetch;
    const sleeps: number[] = [];
    const sleep = async (ms: number) => void sleeps.push(ms);

    const off = createNominatimGeocoder({ userAgent: 'StationzBot/1.0', fetchImpl: fakeFetch });
    expect(await off('Nulle-Part')).toBeNull();
    expect(calls).toHaveLength(0);

    const on = createNominatimGeocoder({ enabled: true, userAgent: 'StationzBot/1.0 (+x)', fetchImpl: fakeFetch, sleep });
    expect(await on('Nulle-Part (81)', { cc: 'FR' })).toMatchObject({ lat: 1.5, lng: 2.5, country_code: 'FR' });
    await on('Autre-Part', { cc: 'FR' });
    await on('Nulle-Part (81)', { cc: 'FR' }); // cache
    expect(calls).toHaveLength(2);
    expect(calls[0]!.ua).toContain('StationzBot');
    expect(calls[0]!.url).toContain('countrycodes=fr');
    expect(sleeps.some((ms) => ms >= 1000 - 50)).toBe(true);
  });
  it('geocode : statique avant Nominatim', async () => {
    let called = false;
    const nominatim = async () => ((called = true), null);
    expect(await geocode('Toulouse', { nominatim })).toMatchObject({ country_code: 'FR', approx: false });
    expect(called).toBe(false);
  });
});
