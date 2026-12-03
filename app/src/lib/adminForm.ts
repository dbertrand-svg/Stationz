import { isValidISODate } from '@/lib/format';
import type { DatePrecision, Race, RaceFormat, RaceType, RegistrationStatus } from '@/types/race';

/** État du formulaire d'édition (tout en chaînes, converti à l'enregistrement). */
export interface RaceForm {
  name: string;
  race_type: RaceType;
  organizer: string;
  date_precision: DatePrecision;
  /** YYYY-MM-DD, ou YYYY-MM si date_precision = 'month' */
  start_date: string;
  end_date: string;
  venue: string;
  city: string;
  region: string;
  country_code: string;
  lat: string;
  lng: string;
  formats: RaceFormat[];
  categories: string[];
  price_min: string;
  price_max: string;
  currency: string;
  registration_url: string;
  registration_status: RegistrationStatus;
  image_url: string;
  source_url: string;
  description_fr: string;
  description_en: string;
  is_sponsored: boolean;
}

export const MANUAL_SOURCE = 'manual';

export const CATEGORY_OPTIONS = ['open', 'pro', 'doubles', 'doubles_mixed', 'doubles_men', 'doubles_women', 'mixed_relay', 'youth', 'adaptive'];
export const STATUS_OPTIONS: RegistrationStatus[] = ['open', 'soon', 'closed', 'sold_out', 'unknown'];

export function emptyForm(): RaceForm {
  return {
    name: '', race_type: 'hyrox', organizer: '', date_precision: 'day', start_date: '', end_date: '', venue: '',
    city: '', region: '', country_code: 'FR', lat: '', lng: '', formats: [], categories: [], price_min: '',
    price_max: '', currency: 'EUR', registration_url: '', registration_status: 'unknown', image_url: '',
    source_url: '', description_fr: '', description_en: '', is_sponsored: false,
  };
}

type RaceLike = Pick<
  Race,
  | 'name' | 'race_type' | 'organizer' | 'date_precision' | 'start_date' | 'end_date' | 'venue' | 'city' | 'region'
  | 'country_code' | 'lat' | 'lng' | 'formats' | 'categories' | 'price_min' | 'price_max' | 'currency'
  | 'registration_url' | 'registration_status' | 'image_url' | 'source_url' | 'description_fr' | 'description_en'
  | 'is_sponsored'
>;

const s = (v: string | number | null | undefined) => (v == null ? '' : String(v));

export function raceToForm(r: RaceLike): RaceForm {
  const month = r.date_precision === 'month';
  return {
    name: r.name, race_type: r.race_type, organizer: s(r.organizer), date_precision: month ? 'month' : 'day',
    start_date: month ? r.start_date.slice(0, 7) : r.start_date, end_date: month ? '' : s(r.end_date),
    venue: s(r.venue), city: r.city, region: s(r.region), country_code: r.country_code, lat: s(r.lat), lng: s(r.lng),
    formats: [...r.formats], categories: [...r.categories], price_min: s(r.price_min), price_max: s(r.price_max),
    currency: r.currency, registration_url: s(r.registration_url), registration_status: r.registration_status,
    image_url: s(r.image_url), source_url: s(r.source_url), description_fr: s(r.description_fr),
    description_en: s(r.description_en), is_sponsored: r.is_sponsored,
  };
}

/** Change la précision en convertissant la date saisie (YYYY-MM-DD <-> YYYY-MM). */
export function withPrecision(form: RaceForm, precision: DatePrecision): RaceForm {
  if (precision === form.date_precision) return form;
  if (precision === 'month') {
    return { ...form, date_precision: 'month', start_date: form.start_date.slice(0, 7), end_date: '' };
  }
  const start = /^\d{4}-\d{2}$/.test(form.start_date) ? `${form.start_date}-01` : form.start_date;
  return { ...form, date_precision: 'day', start_date: start };
}

export interface FieldError {
  /** clé sous `admin.errors.*` */
  key: string;
  params?: Record<string, string | number>;
}
export type FormErrors = Partial<Record<keyof RaceForm, FieldError>>;

const isHttpUrl = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};

/** Accepte « 12,5 » et « 12.5 ». Renvoie null si vide, NaN si invalide. */
export function parseDecimal(v: string): number | null {
  const t = v.trim().replace(',', '.');
  if (t === '') return null;
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN;
}

export function validateForm(f: RaceForm): FormErrors {
  const e: FormErrors = {};
  const name = f.name.trim();
  if (name.length < 2) e.name = { key: 'nameRequired' };
  else if (name.length > 200) e.name = { key: 'nameTooLong', params: { max: 200 } };

  if (f.date_precision === 'month') {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(f.start_date.trim())) e.start_date = { key: 'monthInvalid' };
  } else {
    if (!isValidISODate(f.start_date.trim())) e.start_date = { key: 'dateInvalid' };
    if (f.end_date.trim()) {
      if (!isValidISODate(f.end_date.trim())) e.end_date = { key: 'dateInvalid' };
      else if (!e.start_date && f.end_date.trim() < f.start_date.trim()) e.end_date = { key: 'endBeforeStart' };
    }
  }

  if (!f.city.trim()) e.city = { key: 'cityRequired' };
  if (!/^[A-Za-z]{2}$/.test(f.country_code.trim())) e.country_code = { key: 'countryInvalid' };

  const lat = parseDecimal(f.lat);
  const lng = parseDecimal(f.lng);
  if (lat === null) e.lat = { key: 'latRequired' };
  else if (Number.isNaN(lat) || lat < -90 || lat > 90) e.lat = { key: 'latInvalid' };
  if (lng === null) e.lng = { key: 'lngRequired' };
  else if (Number.isNaN(lng) || lng < -180 || lng > 180) e.lng = { key: 'lngInvalid' };

  const pmin = parseDecimal(f.price_min);
  const pmax = parseDecimal(f.price_max);
  if (pmin !== null && (Number.isNaN(pmin) || pmin < 0)) e.price_min = { key: 'priceInvalid' };
  if (pmax !== null && (Number.isNaN(pmax) || pmax < 0)) e.price_max = { key: 'priceInvalid' };
  if (!e.price_min && !e.price_max && pmin !== null && pmax !== null && pmin > pmax) e.price_max = { key: 'priceOrder' };
  if (!/^[A-Za-z]{3}$/.test(f.currency.trim())) e.currency = { key: 'currencyInvalid' };

  for (const k of ['registration_url', 'image_url', 'source_url'] as const) {
    const v = f[k].trim();
    if (v && !isHttpUrl(v)) e[k] = { key: 'urlInvalid' };
  }
  return e;
}

const nul = (v: string) => (v.trim() === '' ? null : v.trim());

/** Ligne à écrire dans `public.races` (formulaire déjà validé). `location` est un EWKT accepté par PostgREST. */
export function formToRow(f: RaceForm): Record<string, unknown> {
  const month = f.date_precision === 'month';
  const lat = parseDecimal(f.lat) as number;
  const lng = parseDecimal(f.lng) as number;
  return {
    name: f.name.trim(),
    race_type: f.race_type,
    organizer: nul(f.organizer),
    start_date: month ? `${f.start_date.trim()}-01` : f.start_date.trim(),
    date_precision: f.date_precision,
    end_date: month ? null : nul(f.end_date),
    venue: nul(f.venue),
    city: f.city.trim(),
    region: nul(f.region),
    country_code: f.country_code.trim().toUpperCase(),
    location: `SRID=4326;POINT(${lng} ${lat})`,
    formats: f.formats,
    categories: f.categories,
    price_min: parseDecimal(f.price_min),
    price_max: parseDecimal(f.price_max),
    currency: f.currency.trim().toUpperCase(),
    registration_url: nul(f.registration_url),
    registration_status: f.registration_status,
    image_url: nul(f.image_url),
    source_url: nul(f.source_url),
    description_fr: nul(f.description_fr),
    description_en: nul(f.description_en),
    is_sponsored: f.is_sponsored,
  };
}
