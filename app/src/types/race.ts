// COPIE de ../shared/race.ts — ne pas modifier ici ; lancer `npm run sync:contract`.
// Contrat de données partagé entre base, collecteurs et application.
// Toute modification doit être répercutée dans supabase/migrations et app/.

export type RaceType =
  | 'hyrox'
  | 'hyrox_sim'
  | 'deka'
  | 'atlas'
  | 'turf_games'
  | 'spartan_fit'
  | 'other_fitness_race';

export type RaceFormat = 'solo' | 'duo' | 'relay';

export type RegistrationStatus = 'open' | 'soon' | 'closed' | 'sold_out' | 'unknown';

/** 'month' : seul le mois est connu (« date à confirmer ») ; start_date vaut alors le 1er du mois. */
export type DatePrecision = 'day' | 'month';

export interface Race {
  id: string;
  slug: string;
  name: string;
  race_type: RaceType;
  organizer: string | null;
  start_date: string; // ISO date YYYY-MM-DD
  date_precision: DatePrecision; // défaut 'day'
  end_date: string | null;
  venue: string | null;
  city: string;
  region: string | null;
  country_code: string; // ISO 3166-1 alpha-2
  lat: number;
  lng: number;
  formats: RaceFormat[];
  categories: string[]; // ex: "open", "pro", "doubles_mixed"
  price_min: number | null;
  price_max: number | null;
  currency: string; // ISO 4217, ex: EUR
  registration_url: string | null;
  registration_status: RegistrationStatus;
  image_url: string | null;
  description_fr: string | null;
  description_en: string | null;
  source: string;
  source_url: string | null;
  is_sponsored: boolean;
  updated_at: string;
  distance_km?: number | null; // renseigné par search_races si un point est fourni
}

// Ligne produite par un collecteur, avant upsert.
// `date_precision` est optionnel en entrée (défaut 'day').
export interface RaceInput
  extends Omit<Race, 'id' | 'slug' | 'updated_at' | 'distance_km' | 'is_sponsored' | 'date_precision'> {
  source_id: string;
  date_precision?: DatePrecision;
}

export interface SearchParams {
  q?: string;
  types?: RaceType[];
  country_code?: string;
  region?: string;
  city?: string;
  lat?: number;
  lng?: number;
  radius_km?: number;
  date_from?: string;
  date_to?: string;
  formats?: RaceFormat[];
  categories?: string[];
  price_max?: number;
  registration_status?: RegistrationStatus[];
  limit?: number;
  offset?: number;
}
