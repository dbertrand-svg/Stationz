// Contrat de données : source de vérité = ../../shared/race.ts
export type {
  DatePrecision,
  Race,
  RaceFormat,
  RaceInput,
  RaceType,
  RegistrationStatus,
  SearchParams,
} from '../../shared/race.ts';

import type { RaceInput } from '../../shared/race.ts';

/** Un collecteur : `collect()` fait les appels réseau, `parse()` est pure (testable sur fixture). */
export interface Collector {
  name: string;
  collect(): Promise<RaceInput[]>;
  parse(raw: string): RaceInput[];
}
