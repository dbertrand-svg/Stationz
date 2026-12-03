import en from '@/i18n/locales/en.json';
import fr from '@/i18n/locales/fr.json';

type Tree = { [k: string]: string | Tree };

function flatten(obj: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out[key] = v;
    else Object.assign(out, flatten(v, key));
  }
  return out;
}

const placeholders = (s: string) => (s.match(/{{\s*\w+\s*}}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort();

describe('i18n FR/EN parity', () => {
  const f = flatten(fr as Tree);
  const e = flatten(en as Tree);

  it('has exactly the same keys', () => {
    expect(Object.keys(f).sort()).toEqual(Object.keys(e).sort());
  });
  it('has no empty values', () => {
    for (const [k, v] of [...Object.entries(f), ...Object.entries(e)]) expect([k, v.trim().length > 0]).toEqual([k, true]);
  });
  it('uses the same interpolation placeholders in both languages', () => {
    for (const k of Object.keys(f)) expect([k, placeholders(f[k])]).toEqual([k, placeholders(e[k])]);
  });
  it('covers every race type, format and status', () => {
    for (const t of ['hyrox', 'hyrox_sim', 'deka', 'atlas', 'turf_games', 'spartan_fit', 'other_fitness_race']) {
      expect(f[`types.${t}`]).toBeTruthy();
    }
    for (const s of ['open', 'soon', 'closed', 'sold_out', 'unknown']) expect(f[`status.${s}`]).toBeTruthy();
    for (const s of ['solo', 'duo', 'relay']) expect(f[`formats.${s}`]).toBeTruthy();
  });
});
