import { toRpcArgs } from '@/api/races';
import { getRaceBySlug, searchRaces } from '@/api/races';

describe('api (mock fallback, no env vars)', () => {
  it('searchRaces uses the local dataset', async () => {
    const res = await searchRaces({ types: ['hyrox'] });
    expect(res.length).toBeGreaterThan(0);
    expect(res.every((r) => r.race_type === 'hyrox')).toBe(true);
  });
  it('getRaceBySlug finds or returns null', async () => {
    expect((await getRaceBySlug('lyon-sim-2027'))?.city).toBe('Lyon');
    expect(await getRaceBySlug('nope')).toBeNull();
  });
  it('toRpcArgs prefixes keys and drops empty values', () => {
    expect(toRpcArgs({ q: 'x', types: [], city: '', price_max: 0, lat: 1 })).toEqual({ q: 'x', price_max: 0, lat: 1 });
  });
});
