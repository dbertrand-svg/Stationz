import { pathToFileURL } from 'node:url';
import { ALL_COLLECTORS } from './collectors/index.ts';
import { dedupe } from './dedupe.ts';
import { validateRaces } from './schema.ts';
import type { Collector, RaceInput } from './types.ts';
import { USER_AGENT } from './http.ts';

export interface RunOptions {
  collectors: Collector[];
  now?: Date;
  includePast?: boolean;
  log?: (msg: string) => void;
}

export interface RunResult {
  races: RaceInput[];
  perCollector: Record<string, { ok: boolean; count: number; error?: string }>;
}

/** Dernier jour connu de la course (fin de mois si seule la précision « mois » est connue). */
function lastDay(r: RaceInput): string {
  if (r.date_precision === 'month') {
    const [y, m] = r.start_date.split('-').map(Number);
    return new Date(Date.UTC(y!, m!, 0)).toISOString().slice(0, 10);
  }
  return r.end_date ?? r.start_date;
}

/** Exécute tous les collecteurs ; l'échec d'un collecteur n'arrête pas les autres. */
export async function runCollectors(opts: RunOptions): Promise<RunResult> {
  const log = opts.log ?? ((m: string) => console.error(m));
  const today = (opts.now ?? new Date()).toISOString().slice(0, 10);
  const perCollector: RunResult['perCollector'] = {};
  const all: RaceInput[] = [];

  for (const c of opts.collectors) {
    try {
      const raw = await c.collect();
      const valid = validateRaces(raw, (r, issues) =>
        log(`[${c.name}] course invalide ignorée (${(r as { name?: string })?.name ?? '?'}) : ${issues}`),
      );
      const upcoming = opts.includePast ? valid : valid.filter((r) => lastDay(r) >= today);
      perCollector[c.name] = { ok: true, count: upcoming.length };
      all.push(...upcoming);
      log(`[${c.name}] ${upcoming.length} course(s) (${raw.length} brutes)`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      perCollector[c.name] = { ok: false, count: 0, error: msg };
      log(`::warning title=Collecteur ${c.name} en échec::${msg}`);
    }
  }

  const races = dedupe(all, (d, k) => log(`doublon : "${d.name}" (${d.source}) écarté au profit de "${k.name}" (${k.source})`));
  return { races, perCollector };
}

export async function upsertRaces(
  races: RaceInput[],
  env: { url: string; key: string },
  fetchImpl: typeof fetch = fetch,
  chunkSize = 200,
): Promise<void> {
  // `Prefer: params=single-object` : le corps JSON est passé tel quel comme unique argument jsonb
  // de upsert_races(jsonb), quel que soit le nom du paramètre.
  const endpoint = `${env.url.replace(/\/$/, '')}/rest/v1/rpc/upsert_races`;
  for (let i = 0; i < races.length; i += chunkSize) {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        apikey: env.key,
        Authorization: `Bearer ${env.key}`,
        'Content-Type': 'application/json',
        Prefer: 'params=single-object',
        'User-Agent': USER_AGENT,
      },
      body: JSON.stringify(races.slice(i, i + chunkSize)),
    });
    if (!res.ok) throw new Error(`upsert_races HTTP ${res.status} : ${(await res.text()).slice(0, 500)}`);
  }
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  const dryRun = argv.includes('--dry-run');
  const includePast = argv.includes('--include-past');
  const only = argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
  const collectors = ALL_COLLECTORS.filter((c) => !only || only.includes(c.name));

  const { races, perCollector } = await runCollectors({ collectors, includePast });
  const failed = Object.values(perCollector).filter((p) => !p.ok).length;

  if (dryRun) {
    process.stdout.write(JSON.stringify(races, null, 2) + '\n');
    console.error(`dry-run : ${races.length} course(s), ${failed} collecteur(s) en échec`);
    return failed === collectors.length && collectors.length > 0 ? 1 : 0;
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis (ou utiliser --dry-run).');
    return 2;
  }
  if (failed === collectors.length && collectors.length > 0) {
    console.error('Tous les collecteurs ont échoué : aucun upsert.');
    return 1;
  }
  if (races.length === 0) {
    console.error('Aucune course à envoyer.');
    return 0;
  }
  try {
    await upsertRaces(races, { url, key });
    console.error(`upsert : ${races.length} course(s) envoyée(s) (${USER_AGENT})`);
    return 0;
  } catch (e) {
    console.error(`::error title=Upsert Supabase::${(e as Error).message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => process.exit(code));
}
