import { describe, expect, it } from 'vitest';
import { dedupe } from '../src/dedupe.ts';
import { runCollectors, upsertRaces } from '../src/run.ts';
import type { Collector, RaceInput } from '../src/types.ts';

const base: RaceInput = {
  source_id: '1', name: 'Hyrox Test', race_type: 'hyrox_sim', organizer: null, start_date: '2027-03-20', end_date: null,
  venue: null, city: 'Lyon', region: 'Auvergne-Rhône-Alpes', country_code: 'FR', lat: 45.76, lng: 4.83, formats: [],
  categories: [], price_min: null, price_max: null, currency: 'EUR', registration_url: null, registration_status: 'unknown',
  image_url: null, description_fr: null, description_en: null, source: 'a', source_url: null,
};
const now = new Date('2026-12-03T00:00:00Z');

describe('runCollectors', () => {
  it('un collecteur en échec n\'arrête pas les autres ; filtre passé et invalide', async () => {
    const boom: Collector = { name: 'boom', parse: () => [], collect: async () => { throw new Error('HTTP 500'); } };
    const good: Collector = {
      name: 'good', parse: () => [],
      collect: async () => [
        base,
        { ...base, source_id: '2', start_date: '2026-01-01' }, // passé
        { ...base, source_id: '3', lat: 999 }, // invalide
      ],
    };
    const logs: string[] = [];
    const res = await runCollectors({ collectors: [boom, good], now, log: (m) => logs.push(m) });
    expect(res.races.map((r) => r.source_id)).toEqual(['1']);
    expect(res.perCollector.boom).toMatchObject({ ok: false, error: 'HTTP 500' });
    expect(res.perCollector.good).toMatchObject({ ok: true, count: 1 });
    expect(logs.some((l) => l.includes('::warning'))).toBe(true);
  });
});

describe('dedupe', () => {
  it('même (source, source_id) : garde la plus complète', () => {
    const out = dedupe([base, { ...base, venue: 'Halle', price_min: 10, price_max: 10 }]);
    expect(out).toHaveLength(1);
    expect(out[0]!.venue).toBe('Halle');
  });
  it('inter-sources : même date/ville/type et nom proche', () => {
    const b = { ...base, source: 'b', source_id: 'x', name: 'HYROX Test Lyon', venue: 'Halle Tony Garnier' };
    const out = dedupe([base, b, { ...base, source: 'c', source_id: 'y', name: 'Autre chose', start_date: '2027-03-21' }]);
    expect(out).toHaveLength(2);
    expect(out.find((r) => r.start_date === '2027-03-20')!.source).toBe('b');
  });
});

describe('upsertRaces', () => {
  it('appelle le RPC upsert_races par lots avec les en-têtes attendus', async () => {
    const calls: { url: string; headers: Record<string, string>; n: number }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, headers: init.headers as Record<string, string>, n: JSON.parse(init.body as string).length });
      return new Response('null', { status: 200 });
    }) as unknown as typeof fetch;
    const races = Array.from({ length: 5 }, (_, i) => ({ ...base, source_id: String(i) }));
    await upsertRaces(races, { url: 'https://x.supabase.co/', key: 'k' }, fetchImpl, 2);
    expect(calls.map((c) => c.n)).toEqual([2, 2, 1]);
    expect(calls[0]!.url).toBe('https://x.supabase.co/rest/v1/rpc/upsert_races');
    expect(calls[0]!.headers.Prefer).toBe('params=single-object');
    expect(calls[0]!.headers.Authorization).toBe('Bearer k');
  });
  it('lève une erreur si le RPC échoue', async () => {
    const fetchImpl = (async () => new Response('denied', { status: 401 })) as unknown as typeof fetch;
    await expect(upsertRaces([base], { url: 'https://x', key: 'k' }, fetchImpl)).rejects.toThrow(/401/);
  });
});

describe('filtre des courses passées (précision mois)', () => {
  it('garde une course « mois courant » jusqu\'à la fin du mois', async () => {
    const c: Collector = {
      name: 'm', parse: () => [],
      collect: async () => [
        { ...base, source_id: 'm1', start_date: '2026-12-01', date_precision: 'month' },
        { ...base, source_id: 'm2', name: 'Autre', start_date: '2026-11-01', date_precision: 'month' },
      ],
    };
    const { races } = await runCollectors({ collectors: [c], now, log: () => {} });
    expect(races.map((r) => r.source_id)).toEqual(['m1']);
  });
});
