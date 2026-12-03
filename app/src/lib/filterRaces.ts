import type { Race, SearchParams } from '@/types/race';

const EARTH_RADIUS_KM = 6371.0088;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Minuscules + suppression des accents, pour des recherches tolérantes ("Genève" ~ "geneve"). */
export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

function matchesCategory(raceCategories: string[], wanted: string): boolean {
  const w = normalizeText(wanted);
  return raceCategories.some((c) => {
    const rc = normalizeText(c);
    // "doubles" correspond aussi à "doubles_mixed", "doubles_women"...
    return rc === w || rc.startsWith(`${w}_`);
  });
}

/**
 * Filtre pur, miroir de la RPC Supabase `search_races`.
 * - q : sous-chaîne (sans accents) sur nom, ville, lieu, région, organisateur
 * - dates : une course est retenue si elle chevauche [date_from, date_to]
 * - price_max : retenue si price_min <= price_max ; prix inconnu (null) => retenue
 * - rayon : nécessite lat+lng ; sans radius_km, seule distance_km est calculée
 * - tri : date de début, puis distance, puis nom
 */
/** Dernier jour possible de la course (fin de mois si seule la précision « mois » est connue). */
function lastKnownDay(race: Race): string {
  if (race.date_precision === 'month') {
    const [y, m] = race.start_date.split('-').map(Number);
    return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  }
  return race.end_date ?? race.start_date;
}

export function filterRaces(races: readonly Race[], params: SearchParams = {}): Race[] {
  const q = params.q ? normalizeText(params.q) : '';
  const hasPoint = typeof params.lat === 'number' && typeof params.lng === 'number';

  const result: Race[] = [];
  for (const race of races) {
    if (q) {
      const hay = normalizeText(
        [race.name, race.city, race.venue, race.region, race.organizer].filter(Boolean).join(' '),
      );
      if (!q.split(/\s+/).every((tok) => hay.includes(tok))) continue;
    }
    if (params.types?.length && !params.types.includes(race.race_type)) continue;
    if (params.country_code && race.country_code.toUpperCase() !== params.country_code.toUpperCase()) continue;
    if (params.region && !normalizeText(race.region ?? '').includes(normalizeText(params.region))) continue;
    if (params.city && !normalizeText(race.city).includes(normalizeText(params.city))) continue;

    const end = lastKnownDay(race);
    if (params.date_from && end < params.date_from) continue;
    if (params.date_to && race.start_date > params.date_to) continue;

    if (params.formats?.length && !params.formats.some((f) => race.formats.includes(f))) continue;
    if (params.categories?.length && !params.categories.some((c) => matchesCategory(race.categories, c))) continue;
    if (typeof params.price_max === 'number' && race.price_min != null && race.price_min > params.price_max) continue;
    if (params.registration_status?.length && !params.registration_status.includes(race.registration_status)) continue;

    let distance: number | null = null;
    if (hasPoint) {
      distance = haversineKm(params.lat as number, params.lng as number, race.lat, race.lng);
      if (typeof params.radius_km === 'number' && distance > params.radius_km) continue;
    }
    result.push({ ...race, distance_km: distance === null ? null : Math.round(distance * 10) / 10 });
  }

  result.sort(
    (a, b) =>
      a.start_date.localeCompare(b.start_date) ||
      (a.distance_km ?? 0) - (b.distance_km ?? 0) ||
      a.name.localeCompare(b.name),
  );

  const offset = Math.max(0, params.offset ?? 0);
  const limit = params.limit ?? 100;
  return result.slice(offset, offset + limit);
}
