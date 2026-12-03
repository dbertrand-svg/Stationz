// Les variables EXPO_PUBLIC_* sont injectées statiquement par Expo : accès littéral obligatoire.
export const SUPABASE_URL: string | undefined = process.env.EXPO_PUBLIC_SUPABASE_URL || undefined;
export const SUPABASE_ANON_KEY: string | undefined = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || undefined;
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
