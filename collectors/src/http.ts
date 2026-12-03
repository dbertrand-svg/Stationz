import { parseRobots, type RobotsPolicy } from './robots.ts';

export const CONTACT = process.env.BOT_CONTACT ?? 'https://github.com/stationz-app/stationz';
export const USER_AGENT = `StationzBot/1.0 (+${CONTACT})`;

export class RobotsDisallowedError extends Error {}

export interface HttpClientOptions {
  userAgent?: string;
  /** délai minimal entre deux requêtes vers un même hôte (ms) */
  minDelayMs?: number;
  timeoutMs?: number;
  retries?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  log?: (msg: string) => void;
}

export class HttpClient {
  readonly userAgent: string;
  private minDelayMs: number;
  private timeoutMs: number;
  private retries: number;
  private doFetch: typeof fetch;
  private sleep: (ms: number) => Promise<void>;
  private log: (msg: string) => void;
  private lastRequest = new Map<string, number>();
  private robots = new Map<string, Promise<RobotsPolicy>>();

  constructor(opts: HttpClientOptions = {}) {
    this.userAgent = opts.userAgent ?? USER_AGENT;
    this.minDelayMs = opts.minDelayMs ?? 2000;
    this.timeoutMs = opts.timeoutMs ?? 20_000;
    this.retries = opts.retries ?? 2;
    this.doFetch = opts.fetchImpl ?? fetch;
    this.sleep = opts.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms)));
    this.log = opts.log ?? (() => {});
  }

  private async throttle(host: string, extraDelayMs = 0): Promise<void> {
    const delay = Math.max(this.minDelayMs, extraDelayMs);
    const wait = (this.lastRequest.get(host) ?? 0) + delay - Date.now();
    if (wait > 0) await this.sleep(wait);
    this.lastRequest.set(host, Date.now());
  }

  private async rawGet(url: URL, accept: string): Promise<Response> {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= this.retries; attempt++) {
      try {
        await this.throttle(url.host);
        const res = await this.doFetch(url, {
          headers: { 'User-Agent': this.userAgent, Accept: accept, 'Accept-Language': 'fr,en;q=0.8' },
          signal: AbortSignal.timeout(this.timeoutMs),
          redirect: 'follow',
        });
        if (res.status === 429 || res.status >= 500) {
          lastErr = new Error(`HTTP ${res.status} ${url}`);
          await this.sleep(2000 * 2 ** attempt);
          continue;
        }
        return res;
      } catch (e) {
        lastErr = e;
        await this.sleep(1000 * 2 ** attempt);
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
  }

  private robotsFor(url: URL): Promise<RobotsPolicy> {
    let p = this.robots.get(url.origin);
    if (!p) {
      p = (async () => {
        try {
          const res = await this.rawGet(new URL('/robots.txt', url.origin), 'text/plain');
          if (res.status === 404 || res.status === 410) return parseRobots('', this.userAgent);
          if (!res.ok) throw new Error(`robots.txt HTTP ${res.status}`); // prudence : on s'abstient
          return parseRobots(await res.text(), this.userAgent);
        } catch (e) {
          this.log(`robots.txt illisible pour ${url.origin} (${(e as Error).message}) : abstention`);
          return { isAllowed: () => false, crawlDelaySeconds: null } satisfies RobotsPolicy;
        }
      })();
      this.robots.set(url.origin, p);
    }
    return p;
  }

  /** GET texte, après vérification de robots.txt (refus => RobotsDisallowedError). */
  async getText(rawUrl: string, accept = 'text/html,application/xhtml+xml'): Promise<string> {
    const url = new URL(rawUrl);
    const policy = await this.robotsFor(url);
    if (!policy.isAllowed(url.pathname + url.search)) {
      throw new RobotsDisallowedError(`robots.txt interdit ${url.href}`);
    }
    if (policy.crawlDelaySeconds) await this.throttle(url.host, policy.crawlDelaySeconds * 1000);
    const res = await this.rawGet(url, accept);
    if (!res.ok) throw new Error(`HTTP ${res.status} pour ${url.href}`);
    return res.text();
  }
}
