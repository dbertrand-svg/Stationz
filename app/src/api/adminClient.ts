import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from '@/config/env';

let client: SupabaseClient | null = null;

/**
 * Client Supabase du back-office : contrairement au client public, il persiste la session
 * (connexion e-mail + mot de passe ou lien magique). Null si Supabase n'est pas configuré.
 */
export function getAdminClient(): SupabaseClient | null {
  if (!hasSupabase) return null;
  if (!client) {
    client = createClient(SUPABASE_URL as string, SUPABASE_ANON_KEY as string, {
      auth: {
        storage: AsyncStorage,
        storageKey: 'stationz.admin.auth',
        persistSession: true,
        autoRefreshToken: true,
        // Le lien magique revient sur /admin avec les jetons dans l'URL (web uniquement).
        detectSessionInUrl: Platform.OS === 'web',
      },
    });
  }
  return client;
}
