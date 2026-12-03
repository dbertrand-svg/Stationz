import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import { checkIsAdmin } from '@/api/admin';
import { getAdminClient } from '@/api/adminClient';

export type AdminState =
  | { status: 'unconfigured' }
  | { status: 'loading' }
  | { status: 'signed_out' }
  | { status: 'forbidden'; email: string | null }
  | { status: 'error'; message: string }
  | { status: 'ready'; email: string | null };

/** Session Supabase + vérification is_admin(). */
export function useAdminSession(): { state: AdminState; refresh: () => void } {
  const [state, setState] = useState<AdminState>(() =>
    getAdminClient() ? { status: 'loading' } : { status: 'unconfigured' },
  );
  const [nonce, setNonce] = useState(0);
  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    const client = getAdminClient();
    if (!client) {
      setState({ status: 'unconfigured' });
      return;
    }
    let cancelled = false;
    const evaluate = async (session: Session | null) => {
      if (!session) {
        if (!cancelled) setState({ status: 'signed_out' });
        return;
      }
      try {
        const ok = await checkIsAdmin();
        if (!cancelled) {
          const email = session.user.email ?? null;
          setState(ok ? { status: 'ready', email } : { status: 'forbidden', email });
        }
      } catch (e) {
        if (!cancelled) setState({ status: 'error', message: (e as Error).message });
      }
    };
    void client.auth.getSession().then(({ data }) => evaluate(data.session));
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      // Différé : pas d'appel Supabase dans le callback (risque d'interblocage).
      setTimeout(() => void evaluate(session), 0);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [nonce]);

  return { state, refresh };
}
