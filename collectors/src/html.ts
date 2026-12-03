import * as cheerio from 'cheerio';
import { cleanText } from './normalize.ts';

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
type Sel = cheerio.Cheerio<any>;

/** Segments de texte (nœuds texte non vides) d'un élément, dans l'ordre du document. */
export function textSegments($: cheerio.CheerioAPI, el: Sel): string[] {
  const out: string[] = [];
  const walk = (sel: Sel) => {
    sel.contents().each((_, n) => {
      if (n.type === 'text') {
        const t = cleanText(n.data);
        if (t) out.push(t);
      } else if (n.type === 'tag') {
        if (n.name === 'script' || n.name === 'style' || n.name === 'noscript') return;
        walk($(n));
      }
    });
  };
  walk(el);
  return out;
}

export interface JsonLdEvent {
  name?: string;
  url?: string;
  startDate?: string;
  endDate?: string;
  city?: string;
  country?: string;
  venue?: string;
  priceMin?: number;
  priceMax?: number;
  currency?: string;
  image?: string;
}

const EVENT_TYPES = new Set(['Event', 'SportsEvent', 'SportsCompetition']);

function asArray<T>(v: T | T[] | undefined | null): T[] {
  return v == null ? [] : Array.isArray(v) ? v : [v];
}

function collectNodes(v: unknown, out: Record<string, unknown>[]): void {
  if (Array.isArray(v)) return v.forEach((x) => collectNodes(x, out));
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    out.push(o);
    if (o['@graph']) collectNodes(o['@graph'], out);
  }
}

/** Événements schema.org présents dans les blocs <script type="application/ld+json">. */
export function extractJsonLdEvents(html: string): JsonLdEvent[] {
  const $ = cheerio.load(html);
  const nodes: Record<string, unknown>[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      collectNodes(JSON.parse($(el).text()), nodes);
    } catch {
      /* bloc invalide : ignoré */
    }
  });
  const events: JsonLdEvent[] = [];
  for (const n of nodes) {
    const types = asArray(n['@type'] as string | string[] | undefined);
    if (!types.some((t) => EVENT_TYPES.has(t))) continue;
    const loc = asArray<Record<string, unknown>>(n.location as Record<string, unknown> | undefined)[0];
    const addr = loc?.address as Record<string, unknown> | string | undefined;
    const offers = asArray(n.offers as Record<string, unknown> | Record<string, unknown>[] | undefined);
    const prices = offers
      .flatMap((o) => [o.price, o.lowPrice, o.highPrice])
      .map((p) => (p === undefined || p === '' ? NaN : Number(p)))
      .filter((p) => Number.isFinite(p));
    const country = typeof addr === 'object' ? addr?.addressCountry : undefined;
    const image = asArray(n.image as string | string[] | undefined)[0];
    events.push({
      name: typeof n.name === 'string' ? cleanText(n.name) : undefined,
      url: typeof n.url === 'string' ? n.url : undefined,
      startDate: typeof n.startDate === 'string' ? n.startDate : undefined,
      endDate: typeof n.endDate === 'string' ? n.endDate : undefined,
      city: typeof addr === 'object' && typeof addr?.addressLocality === 'string' ? addr.addressLocality : undefined,
      country: typeof country === 'string' ? country : typeof country === 'object' && country ? String((country as Record<string, unknown>).name ?? '') : undefined,
      venue: typeof loc?.name === 'string' ? loc.name : undefined,
      priceMin: prices.length ? Math.min(...prices) : undefined,
      priceMax: prices.length ? Math.max(...prices) : undefined,
      currency: offers.map((o) => o.priceCurrency).find((c): c is string => typeof c === 'string'),
      image: typeof image === 'string' ? image : undefined,
    });
  }
  return events;
}
