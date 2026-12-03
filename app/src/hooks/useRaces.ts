import { useEffect, useState } from 'react';
import { searchRaces } from '@/api/races';
import { todayISO } from '@/lib/format';
import type { Race, SearchParams } from '@/types/race';

interface State {
  races: Race[];
  loading: boolean;
  error: Error | null;
}

/** Recherche avec debounce ; par défaut ne renvoie que les courses à venir. */
export function useRaces(params: SearchParams, reloadKey = 0, debounceMs = 250): State & { reload: () => void } {
  const [state, setState] = useState<State>({ races: [], loading: true, error: null });
  const [tick, setTick] = useState(0);
  const key = JSON.stringify(params);

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    const timer = setTimeout(() => {
      const effective: SearchParams = { ...(JSON.parse(key) as SearchParams) };
      if (!effective.date_from) effective.date_from = todayISO();
      searchRaces(effective)
        .then((races) => !cancelled && setState({ races, loading: false, error: null }))
        .catch((e: unknown) =>
          !cancelled && setState({ races: [], loading: false, error: e instanceof Error ? e : new Error(String(e)) }),
        );
    }, debounceMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, tick, reloadKey, debounceMs]);

  return { ...state, reload: () => setTick((t) => t + 1) };
}
