import type { Race, SearchParams } from '@/types/race';
import { filterRaces } from '@/lib/filterRaces';
import { MOCK_RACES } from './mockRaces';
import { getSupabase } from './supabase';

/**
 * Convertit SearchParams vers les arguments nommés de la RPC `search_races`
 * (noms identiques à la signature SQL). Seul endroit à adapter si la signature SQL diffère.
 */
export function toRpcArgs(params: SearchParams): Record<string, unknown> {
  const args: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value) && value.length === 0) continue;
    args[key] = value;
  }
  return args;
}

function num(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Normalise une ligne Postgres (numeric -> string, tableaux null...) vers le contrat Race. */
export function normalizeRow(row: Record<string, unknown>): Race {
  const r = row as unknown as Race;
  return {
    ...r,
    lat: Number(row.lat),
    lng: Number(row.lng),
    price_min: num(row.price_min),
    price_max: num(row.price_max),
    distance_km: num(row.distance_km),
    formats: r.formats ?? [],
    categories: r.categories ?? [],
    date_precision: r.date_precision === 'month' ? 'month' : 'day',
    currency: r.currency ?? 'EUR',
    is_sponsored: Boolean(r.is_sponsored),
  };
}

export async function searchRaces(params: SearchParams = {}): Promise<Race[]> {
  const supabase = getSupabase();
  if (!supabase) return filterRaces(MOCK_RACES, params);
  const { data, error } = await supabase.rpc('search_races', toRpcArgs(params));
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map(normalizeRow);
}

export async function getRaceBySlug(slug: string): Promise<Race | null> {
  const supabase = getSupabase();
  if (!supabase) return MOCK_RACES.find((r) => r.slug === slug) ?? null;
  const { data, error } = await supabase.rpc('get_race_by_slug', { slug });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  return row ? normalizeRow(row as Record<string, unknown>) : null;
}
