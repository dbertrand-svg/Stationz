import { normalizeKey } from './normalize.ts';
import type { RaceInput } from './types.ts';

function completeness(r: RaceInput): number {
  let n = 0;
  for (const v of [r.organizer, r.venue, r.region, r.end_date, r.price_min, r.registration_url, r.source_url]) if (v !== null) n++;
  n += r.formats.length + r.categories.length;
  if (r.registration_status !== 'unknown') n++;
  return n;
}

function tokens(name: string): Set<string> {
  const stop = new Set(['de', 'du', 'la', 'le', 'les', 'by', 'the', 'hyrox', 'race', 'simulation']);
  return new Set(normalizeKey(name).split(' ').filter((t) => t.length > 1 && !stop.has(t)));
}

function similar(a: string, b: string): boolean {
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.size === 0 || tb.size === 0) return normalizeKey(a) === normalizeKey(b);
  const inter = [...ta].filter((t) => tb.has(t)).length;
  return inter / Math.min(ta.size, tb.size) >= 0.6;
}

/**
 * 1) même (source, source_id) -> on garde la fiche la plus complète ;
 * 2) même date + même ville + même type + noms proches, sources différentes -> on garde la plus complète
 *    (à égalité : la première dans l'ordre d'entrée = collecteur prioritaire).
 */
export function dedupe(races: RaceInput[], onDrop: (dropped: RaceInput, kept: RaceInput) => void = () => {}): RaceInput[] {
  const bySource = new Map<string, RaceInput>();
  for (const r of races) {
    const key = `${r.source}\u0000${r.source_id}`;
    const prev = bySource.get(key);
    if (!prev) bySource.set(key, r);
    else if (completeness(r) > completeness(prev)) {
      onDrop(prev, r);
      bySource.set(key, r);
    } else onDrop(r, prev);
  }

  const kept: RaceInput[] = [];
  for (const r of bySource.values()) {
    const i = kept.findIndex(
      (k) =>
        k.source !== r.source &&
        k.start_date === r.start_date &&
        k.race_type === r.race_type &&
        normalizeKey(k.city) === normalizeKey(r.city) &&
        similar(k.name, r.name),
    );
    if (i === -1) kept.push(r);
    else if (completeness(r) > completeness(kept[i]!)) {
      onDrop(kept[i]!, r);
      kept[i] = r;
    } else onDrop(r, kept[i]!);
  }
  return kept;
}
