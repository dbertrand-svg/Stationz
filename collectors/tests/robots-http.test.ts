import { describe, expect, it } from 'vitest';
import { HttpClient, RobotsDisallowedError } from '../src/http.ts';
import { parseRobots } from '../src/robots.ts';

const ROBOTS = `
User-agent: ClaudeBot
Disallow: /

User-agent: *
Disallow: /api/
Disallow: /checkout
Allow: /api/public
Disallow: /*?sortBy=
Disallow: /catalog-export.json$
Crawl-delay: 1
`;

describe('robots.txt', () => {
  const p = parseRobots(ROBOTS, 'StationzBot/1.0 (+x)');
  it('applique le groupe *', () => {
    expect(p.isAllowed('/event/foo-1')).toBe(true);
    expect(p.isAllowed('/api/v1/x')).toBe(false);
    expect(p.isAllowed('/api/public/x')).toBe(true); // motif le plus long
    expect(p.isAllowed('/checkout/fr')).toBe(false);
    expect(p.isAllowed('/liste?sortBy=date')).toBe(false);
    expect(p.isAllowed('/catalog-export.json')).toBe(false);
    expect(p.isAllowed('/catalog-export.json.bak')).toBe(true);
    expect(p.crawlDelaySeconds).toBe(1);
  });
  it('groupe spécifique prioritaire', () => {
    expect(parseRobots(ROBOTS, 'ClaudeBot/1.0').isAllowed('/event/x')).toBe(false);
  });
  it('robots vide => tout autorisé', () => {
    expect(parseRobots('', 'x').isAllowed('/a')).toBe(true);
  });
});

describe('HttpClient', () => {
  const mk = (routes: Record<string, { status?: number; body: string }>) => {
    const seen: { url: string; ua: string; t: number }[] = [];
    const fetchImpl = (async (url: URL, init: RequestInit) => {
      const r = routes[url.pathname];
      seen.push({ url: url.href, ua: (init.headers as Record<string, string>)['User-Agent']!, t: Date.now() });
      return r ? new Response(r.body, { status: r.status ?? 200 }) : new Response('nf', { status: 404 });
    }) as unknown as typeof fetch;
    return { seen, client: new HttpClient({ fetchImpl, minDelayMs: 0, sleep: async () => {}, retries: 0 }) };
  };

  it('envoie le User-Agent StationzBot et respecte robots.txt', async () => {
    const { client, seen } = mk({ '/robots.txt': { body: 'User-agent: *\nDisallow: /private' }, '/ok': { body: 'hello' } });
    expect(await client.getText('https://example.test/ok')).toBe('hello');
    await expect(client.getText('https://example.test/private/x')).rejects.toBeInstanceOf(RobotsDisallowedError);
    expect(seen.every((s) => s.ua.startsWith('StationzBot/1.0 (+'))).toBe(true);
  });
  it('s\'abstient si robots.txt est inaccessible (5xx)', async () => {
    const { client } = mk({ '/robots.txt': { status: 503, body: '' }, '/ok': { body: 'x' } });
    await expect(client.getText('https://example.test/ok')).rejects.toBeInstanceOf(RobotsDisallowedError);
  });
  it('robots.txt 404 => autorisé', async () => {
    const { client } = mk({ '/ok': { body: 'x' } });
    expect(await client.getText('https://example.test/ok')).toBe('x');
  });
  it('limite le débit par hôte', async () => {
    const sleeps: number[] = [];
    const client = new HttpClient({
      fetchImpl: (async () => new Response('x')) as unknown as typeof fetch,
      minDelayMs: 2000, retries: 0, sleep: async (ms) => void sleeps.push(ms),
    });
    await client.getText('https://example.test/a');
    await client.getText('https://example.test/b');
    expect(sleeps.some((ms) => ms > 1000)).toBe(true);
  });
});
