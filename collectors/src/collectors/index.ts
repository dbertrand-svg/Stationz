import type { Collector } from '../types.ts';
import { collector as milesrepublic } from './milesrepublic.ts';
import { collector as turfgames } from './turfgames.ts';

// Ordre = priorité en cas de doublon inter-sources.
// Pas de collecteur pour HYROX officiel ni DEKA/Spartan (à éviter, cf. SOURCES.md) ni Atlas Race
// (aucune donnée exploitable accessible).
export const ALL_COLLECTORS: Collector[] = [turfgames, milesrepublic];
