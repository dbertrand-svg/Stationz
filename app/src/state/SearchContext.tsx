import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { SearchParams } from '@/types/race';

/** Filtres de l'utilisateur (sans pagination). */
export type SearchFilters = Omit<SearchParams, 'limit' | 'offset'>;

interface SearchContextValue {
  filters: SearchFilters;
  setFilters: (next: SearchFilters) => void;
  patch: (partial: SearchFilters) => void;
  reset: () => void;
  /** Nombre de filtres actifs hors recherche texte (pour le badge). */
  activeCount: number;
}

const Ctx = createContext<SearchContextValue | null>(null);

export function countActiveFilters(f: SearchFilters): number {
  let n = 0;
  if (f.types?.length) n++;
  if (f.country_code) n++;
  if (f.region) n++;
  if (f.city) n++;
  if (typeof f.lat === 'number' && typeof f.lng === 'number') n++;
  if (f.date_from || f.date_to) n++;
  if (f.formats?.length) n++;
  if (f.categories?.length) n++;
  if (typeof f.price_max === 'number') n++;
  if (f.registration_status?.length) n++;
  return n;
}

export function SearchProvider({ children }: { children: React.ReactNode }) {
  const [filters, setFilters] = useState<SearchFilters>({});
  const patch = useCallback((partial: SearchFilters) => setFilters((prev) => ({ ...prev, ...partial })), []);
  const reset = useCallback(() => setFilters({}), []);
  const value = useMemo(
    () => ({ filters, setFilters, patch, reset, activeCount: countActiveFilters(filters) }),
    [filters, patch, reset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSearch(): SearchContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSearch doit être utilisé dans <SearchProvider>');
  return v;
}
