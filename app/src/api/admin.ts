import type { Race } from '@/types/race';
import { getAdminClient } from './adminClient';
import { normalizeRow } from './races';

export interface AdminRace extends Race {
  source_id: string;
}

function client() {
  const c = getAdminClient();
  if (!c) throw new Error('Supabase not configured');
  return c;
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { error } = await client().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message);
}

export async function sendMagicLink(email: string, redirectTo?: string): Promise<void> {
  const { error } = await client().auth.signInWithOtp({
    email: email.trim(),
    options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
  });
  if (error) throw new Error(error.message);
}

export async function signOut(): Promise<void> {
  await client().auth.signOut();
}

export async function checkIsAdmin(): Promise<boolean> {
  const { data, error } = await client().rpc('is_admin');
  if (error) throw new Error(error.message);
  return data === true;
}

export async function listAdminRaces(q: string, includePast: boolean): Promise<AdminRace[]> {
  const { data, error } = await client().rpc('admin_list_races', { q: q.trim() || null, include_past: includePast });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    ...normalizeRow(row),
    source_id: String(row.source_id ?? ''),
  }));
}

export async function getAdminRace(id: string): Promise<AdminRace | null> {
  const { data, error } = await client().from('races').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { ...normalizeRow(data as Record<string, unknown>), source_id: String(data.source_id ?? '') } : null;
}

/** Création (source = 'manual' ; slug et source_id générés par la base) ou mise à jour. */
export async function saveRace(row: Record<string, unknown>, id?: string): Promise<string> {
  const db = client();
  if (id) {
    const { data, error } = await db.from('races').update(row).eq('id', id).eq('source', 'manual').select('id');
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error('Not updated (not a manual entry, or not allowed)');
    return id;
  }
  const { data, error } = await db.from('races').insert({ ...row, source: 'manual' }).select('id').single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function deleteRace(id: string): Promise<void> {
  const { data, error } = await client().from('races').delete().eq('id', id).eq('source', 'manual').select('id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('Not deleted (not a manual entry, or not allowed)');
}
