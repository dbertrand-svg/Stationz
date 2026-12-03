// Recopie le contrat partagé (../shared/race.ts) dans src/types/race.ts.
import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync(new URL('../../shared/race.ts', import.meta.url), 'utf8');
const header = '// COPIE de ../shared/race.ts — ne pas modifier ici ; lancer `npm run sync:contract`.\n';
writeFileSync(new URL('../src/types/race.ts', import.meta.url), header + src);
console.log('src/types/race.ts mis à jour');
