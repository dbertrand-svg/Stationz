import { MOCK_RACES } from '@/api/mockRaces';
import { normalizeRow } from '@/api/races';
import { filterRaces } from '@/lib/filterRaces';
import { emptyForm, formToRow, parseDecimal, raceToForm, validateForm, withPrecision, type RaceForm } from '@/lib/adminForm';
import { formatRaceDate } from '@/lib/format';
import en from '@/i18n/locales/en.json';
import fr from '@/i18n/locales/fr.json';

const valid = (over: Partial<RaceForm> = {}): RaceForm => ({
  ...emptyForm(),
  name: 'HYROX Toulouse',
  start_date: '2027-03-20',
  city: 'Toulouse',
  lat: '43.6047',
  lng: '1,4442',
  ...over,
});

describe('validateForm', () => {
  it('accepts a minimal valid form', () => {
    expect(validateForm(valid())).toEqual({});
  });
  it('reports clear errors', () => {
    const e = validateForm(
      valid({
        name: 'x', start_date: '2027-02-30', city: ' ', country_code: 'FRA', lat: '91', lng: '', price_min: '50',
        price_max: '20', currency: 'E', registration_url: 'ftp://x', image_url: 'nope',
      }),
    );
    expect(Object.keys(e).sort()).toEqual(
      ['city', 'country_code', 'currency', 'image_url', 'lat', 'lng', 'name', 'price_max', 'registration_url', 'start_date'].sort(),
    );
    expect(e.lng?.key).toBe('lngRequired');
    expect(e.price_max?.key).toBe('priceOrder');
  });
  it('checks end date order', () => {
    expect(validateForm(valid({ end_date: '2027-03-19' })).end_date?.key).toBe('endBeforeStart');
    expect(validateForm(valid({ end_date: '2027-03-21' }))).toEqual({});
  });
  it('month precision expects YYYY-MM', () => {
    expect(validateForm(valid({ date_precision: 'month', start_date: '2027-03-20' })).start_date?.key).toBe('monthInvalid');
    expect(validateForm(valid({ date_precision: 'month', start_date: '2027-13' })).start_date?.key).toBe('monthInvalid');
    expect(validateForm(valid({ date_precision: 'month', start_date: '2027-03' }))).toEqual({});
  });
  it('every error key exists in both locales', () => {
    const keys = [
      'nameRequired', 'nameTooLong', 'dateInvalid', 'monthInvalid', 'endBeforeStart', 'cityRequired', 'countryInvalid',
      'latRequired', 'latInvalid', 'lngRequired', 'lngInvalid', 'priceInvalid', 'priceOrder', 'currencyInvalid', 'urlInvalid',
    ];
    const bad = validateForm(valid({ name: 'x'.repeat(300), start_date: 'z', city: '', country_code: '', lat: 'a', lng: 'b', price_min: '-1', price_max: 'x', currency: '', registration_url: 'z' }));
    for (const f of Object.values(bad)) expect(keys).toContain(f!.key);
    for (const k of keys) {
      expect((fr.admin.errors as Record<string, string>)[k]).toBeTruthy();
      expect((en.admin.errors as Record<string, string>)[k]).toBeTruthy();
    }
  });
});

describe('formToRow', () => {
  it('builds the DB row (EWKT location, decimal comma, null for blanks)', () => {
    const row = formToRow(valid({ country_code: 'fr', price_min: '12,5', currency: 'eur', organizer: ' ' }));
    expect(row).toMatchObject({
      name: 'HYROX Toulouse', start_date: '2027-03-20', date_precision: 'day', end_date: null, country_code: 'FR',
      location: 'SRID=4326;POINT(1.4442 43.6047)', price_min: 12.5, price_max: null, currency: 'EUR', organizer: null,
    });
    expect(row).not.toHaveProperty('source');
  });
  it('month precision stores the 1st of the month and no end date', () => {
    const row = formToRow(valid({ date_precision: 'month', start_date: '2027-03', end_date: '2027-03-21' }));
    expect(row).toMatchObject({ start_date: '2027-03-01', date_precision: 'month', end_date: null });
  });
  it('round-trips through raceToForm', () => {
    const f = valid({ date_precision: 'month', start_date: '2027-03', formats: ['solo'], categories: ['open'] });
    const row = formToRow(f) as Record<string, any>;
    const back = raceToForm({ ...row, lat: 43.6047, lng: 1.4442 } as any);
    expect(back.start_date).toBe('2027-03');
    expect(back.date_precision).toBe('month');
    expect(back.formats).toEqual(['solo']);
  });
});

describe('withPrecision / parseDecimal', () => {
  it('converts the date between precisions', () => {
    const m = withPrecision(valid({ end_date: '2027-03-21' }), 'month');
    expect(m).toMatchObject({ date_precision: 'month', start_date: '2027-03', end_date: '' });
    expect(withPrecision(m, 'day').start_date).toBe('2027-03-01');
  });
  it('parses decimals', () => {
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('1,5')).toBe(1.5);
    expect(parseDecimal('1e3')).toBeNaN();
  });
});

describe('month-precision display', () => {
  const race = { start_date: '2027-03-01', end_date: null, date_precision: 'month' as const };
  it('FR / EN labels', () => {
    expect(formatRaceDate(race, 'fr-FR', (d) => fr.common.dateTbc.replace('{{date}}', d))).toBe('Mars 2027 (date à confirmer)');
    expect(formatRaceDate(race, 'en-GB', (d) => en.common.dateTbc.replace('{{date}}', d))).toBe('March 2027 (date TBC)');
  });
  it('day precision keeps the range format', () => {
    expect(formatRaceDate({ ...race, date_precision: 'day' }, 'en-GB', () => 'x')).toMatch(/1 Mar 2027/);
  });
  it('normalizeRow defaults date_precision to day', () => {
    expect(normalizeRow({ ...MOCK_RACES[0] as any, date_precision: undefined }).date_precision).toBe('day');
    expect(normalizeRow({ ...MOCK_RACES[0] as any, date_precision: 'month' }).date_precision).toBe('month');
  });
  it('month races stay visible until the end of the month', () => {
    const tbc = MOCK_RACES.find((r) => r.date_precision === 'month')!;
    expect(tbc.start_date).toBe('2027-03-01');
    expect(filterRaces(MOCK_RACES, { date_from: '2027-03-25' }).some((r) => r.slug === tbc.slug)).toBe(true);
    expect(filterRaces(MOCK_RACES, { date_from: '2027-04-01' }).some((r) => r.slug === tbc.slug)).toBe(false);
  });
});
