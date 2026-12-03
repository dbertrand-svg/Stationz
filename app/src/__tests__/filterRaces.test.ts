import { MOCK_RACES } from '@/api/mockRaces';
import { filterRaces, haversineKm, normalizeText } from '@/lib/filterRaces';
import { isValidISODate } from '@/lib/format';

const slugs = (p = {}) => filterRaces(MOCK_RACES, p).map((r) => r.slug);

describe('haversineKm', () => {
  it('returns 0 for identical points', () => {
    expect(haversineKm(48.85, 2.35, 48.85, 2.35)).toBeCloseTo(0, 6);
  });
  it('Paris -> Lyon is about 392 km', () => {
    expect(haversineKm(48.8566, 2.3522, 45.764, 4.8357)).toBeGreaterThan(385);
    expect(haversineKm(48.8566, 2.3522, 45.764, 4.8357)).toBeLessThan(395);
  });
  it('is symmetric', () => {
    expect(haversineKm(43.6, 1.44, 50.63, 3.06)).toBeCloseTo(haversineKm(50.63, 3.06, 43.6, 1.44), 6);
  });
});

describe('normalizeText', () => {
  it('strips accents and case', () => {
    expect(normalizeText('  Île-de-France ')).toBe('ile-de-france');
  });
});

describe('mock dataset', () => {
  it('has ~12 races in 2027 with unique slugs and valid dates', () => {
    expect(MOCK_RACES.length).toBeGreaterThanOrEqual(12);
    expect(new Set(MOCK_RACES.map((r) => r.slug)).size).toBe(MOCK_RACES.length);
    for (const r of MOCK_RACES) {
      expect(r.start_date.startsWith('2027-')).toBe(true);
      expect(isValidISODate(r.start_date)).toBe(true);
      expect(r.image_url).toBeNull();
    }
  });
});

describe('filterRaces', () => {
  it('returns everything sorted by start date without params', () => {
    const res = filterRaces(MOCK_RACES);
    expect(res).toHaveLength(MOCK_RACES.length);
    const dates = res.map((r) => r.start_date);
    expect(dates).toEqual([...dates].sort());
  });

  it('filters by text, accent-insensitive, on city/name', () => {
    expect(slugs({ q: 'bruxelles' })).toEqual(['brussels-hybrid-2027']);
    expect(slugs({ q: 'ile de france' })).toEqual(['paris-grand-palais-2027']); // jetons AND
    expect(slugs({ q: 'ÎLE-DE' })).toEqual(['paris-grand-palais-2027']);
    expect(slugs({ q: 'lyon simulation' })).toEqual(['lyon-sim-2027']);
  });

  it('filters by types (any-of)', () => {
    const res = filterRaces(MOCK_RACES, { types: ['deka', 'atlas'] });
    expect(res.length).toBeGreaterThan(0);
    expect(res.every((r) => r.race_type === 'deka' || r.race_type === 'atlas')).toBe(true);
  });

  it('filters by country, region, city', () => {
    expect(filterRaces(MOCK_RACES, { country_code: 'fr' }).every((r) => r.country_code === 'FR')).toBe(true);
    expect(slugs({ country_code: 'DE' })).toEqual(['berlin-hybrid-2027']);
    expect(slugs({ region: 'occitanie' })).toEqual(['toulouse-deka-2027']);
    expect(slugs({ city: 'toulouse' })).toEqual(['toulouse-deka-2027']);
  });

  it('applies date range with overlap semantics', () => {
    // Paris : 23-24 janvier. Une fenêtre commençant le 24 doit le retenir (chevauchement).
    expect(slugs({ date_from: '2027-01-24', date_to: '2027-01-31' })).toEqual(['paris-grand-palais-2027']);
    expect(slugs({ date_from: '2027-01-25', date_to: '2027-02-01' })).toEqual([]);
    expect(slugs({ date_from: '2027-12-01' })).toEqual([]);
    expect(slugs({ date_to: '2027-01-22' })).toEqual([]);
  });

  it('filters by formats (any-of) and categories (prefix-aware)', () => {
    expect(filterRaces(MOCK_RACES, { formats: ['relay'] }).every((r) => r.formats.includes('relay'))).toBe(true);
    const doubles = filterRaces(MOCK_RACES, { categories: ['doubles'] });
    expect(doubles.map((r) => r.slug)).toContain('lille-turf-2027'); // seulement doubles_mixed
    expect(slugs({ categories: ['pro'] })).not.toContain('lille-turf-2027');
  });

  it('filters by max price; unknown price is kept', () => {
    const res = filterRaces(MOCK_RACES, { price_max: 40 });
    expect(res.every((r) => r.price_min == null || r.price_min <= 40)).toBe(true);
    expect(res.map((r) => r.slug)).toEqual(expect.arrayContaining(['lyon-sim-2027', 'nantes-fit-race-2027']));
    expect(res.map((r) => r.slug)).not.toContain('paris-grand-palais-2027');
  });

  it('filters by registration status', () => {
    expect(slugs({ registration_status: ['sold_out', 'closed'] }).sort()).toEqual(
      ['barcelona-deka-2027', 'marseille-spartan-fit-2027'].sort(),
    );
  });

  it('computes distance and applies radius around a point (Toulouse)', () => {
    const toulouse = { lat: 43.6045, lng: 1.4442 };
    const near = filterRaces(MOCK_RACES, { ...toulouse, radius_km: 50 });
    expect(near.map((r) => r.slug)).toEqual(['toulouse-deka-2027']);
    expect(near[0].distance_km).toBeLessThan(10);

    const wide = filterRaces(MOCK_RACES, { ...toulouse, radius_km: 400 });
    const wideSlugs = wide.map((r) => r.slug);
    expect(wideSlugs).toEqual(expect.arrayContaining(['toulouse-deka-2027', 'bordeaux-atlas-2027', 'barcelona-deka-2027']));
    expect(wideSlugs).not.toContain('lille-turf-2027');
    expect(wide.every((r) => (r.distance_km ?? Infinity) <= 400)).toBe(true);
  });

  it('computes distance without radius but does not filter', () => {
    const res = filterRaces(MOCK_RACES, { lat: 48.85, lng: 2.35 });
    expect(res).toHaveLength(MOCK_RACES.length);
    expect(res.every((r) => typeof r.distance_km === 'number')).toBe(true);
  });

  it('ignores radius when no point is given', () => {
    expect(filterRaces(MOCK_RACES, { radius_km: 10 })).toHaveLength(MOCK_RACES.length);
  });

  it('combines filters and paginates', () => {
    expect(slugs({ types: ['hyrox'], country_code: 'FR' })).toEqual(['paris-grand-palais-2027']);
    expect(filterRaces(MOCK_RACES, { limit: 3 })).toHaveLength(3);
    const all = slugs();
    expect(slugs({ limit: 2, offset: 2 })).toEqual(all.slice(2, 4));
  });

  it('does not mutate the source dataset', () => {
    const before = JSON.stringify(MOCK_RACES);
    filterRaces(MOCK_RACES, { lat: 1, lng: 1, radius_km: 99999 });
    expect(JSON.stringify(MOCK_RACES)).toBe(before);
  });
});
