import { z } from 'zod';
import type { RaceInput } from './types.ts';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(Date.parse(s)), 'date invalide');
const nullableStr = z.string().min(1).nullable();
const nullableUrl = z.url({ protocol: /^https?$/ }).nullable();

export const RaceInputSchema = z
  .object({
    source_id: z.string().min(1),
    name: z.string().min(2).max(200),
    race_type: z.enum(['hyrox', 'hyrox_sim', 'deka', 'atlas', 'turf_games', 'spartan_fit', 'other_fitness_race']),
    organizer: nullableStr,
    start_date: isoDate,
    date_precision: z.enum(['day', 'month']).default('day'),
    end_date: isoDate.nullable(),
    venue: nullableStr,
    city: z.string().min(1),
    region: nullableStr,
    country_code: z.string().regex(/^[A-Z]{2}$/),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    formats: z.array(z.enum(['solo', 'duo', 'relay'])),
    categories: z.array(z.string().min(1)),
    price_min: z.number().min(0).nullable(),
    price_max: z.number().min(0).nullable(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    registration_url: nullableUrl,
    registration_status: z.enum(['open', 'soon', 'closed', 'sold_out', 'unknown']),
    image_url: nullableUrl,
    description_fr: z.string().nullable(),
    description_en: z.string().nullable(),
    source: z.string().min(1),
    source_url: nullableUrl,
  })
  .strict()
  .refine((r) => r.end_date === null || r.end_date >= r.start_date, { message: 'end_date < start_date', path: ['end_date'] })
  .refine((r) => r.date_precision === 'day' || (r.start_date.endsWith('-01') && r.end_date === null), {
    message: 'precision month : start_date = 1er du mois, sans end_date',
    path: ['date_precision'],
  })
  .refine((r) => r.price_min === null || r.price_max === null || r.price_min <= r.price_max, {
    message: 'price_min > price_max',
    path: ['price_min'],
  });

/** Vérification de compatibilité avec le contrat partagé (échoue à la compilation si divergence). */
type Check = z.infer<typeof RaceInputSchema> extends RaceInput ? true : never;
const _check: Check = true;
void _check;

export function validateRaces(
  races: unknown[],
  onInvalid: (race: unknown, issues: string) => void = () => {},
): RaceInput[] {
  const ok: RaceInput[] = [];
  for (const r of races) {
    const res = RaceInputSchema.safeParse(r);
    if (res.success) ok.push(res.data);
    else onInvalid(r, res.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  }
  return ok;
}
