import type { RaceType, RegistrationStatus } from '@/types/race';
import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export const colors = {
  bg: '#F6F7FB',
  surface: '#FFFFFF',
  text: '#0F172A',
  textMuted: '#475569',
  border: '#E2E8F0',
  primary: '#D9480F',
  primaryDark: '#9A3412',
  onPrimary: '#FFFFFF',
  danger: '#B91C1C',
};

/** Dégradé de marque (orange -> magenta -> violet). */
export const brandGradient = ['#D9480F', '#C2185B', '#6D28D9'] as const;

export const radius = { sm: 8, md: 14, lg: 20, pill: 999 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const MAX_WIDTH = 960;

export const font = {
  black: { fontWeight: '900' as const },
  bold: { fontWeight: '800' as const },
  semi: { fontWeight: '600' as const },
};

interface TypeTheme {
  gradient: readonly [string, string];
  /** Couleur unie assez sombre pour du texte blanc (contraste >= 4.5). */
  solid: string;
  icon: IconName;
}

export const typeThemes: Record<RaceType, TypeTheme> = {
  hyrox: { gradient: ['#C2410C', '#F59E0B'], solid: '#C2410C', icon: 'barbell' },
  hyrox_sim: { gradient: ['#6D28D9', '#DB2777'], solid: '#6D28D9', icon: 'fitness' },
  deka: { gradient: ['#1D4ED8', '#06B6D4'], solid: '#1D4ED8', icon: 'flash' },
  atlas: { gradient: ['#047857', '#34D399'], solid: '#047857', icon: 'earth' },
  turf_games: { gradient: ['#15803D', '#A3E635'], solid: '#166534', icon: 'leaf' },
  spartan_fit: { gradient: ['#991B1B', '#F43F5E'], solid: '#B91C1C', icon: 'shield' },
  other_fitness_race: { gradient: ['#334155', '#94A3B8'], solid: '#475569', icon: 'stopwatch' },
};

export const RACE_TYPES = Object.keys(typeThemes) as RaceType[];

export const statusColors: Record<RegistrationStatus, { bg: string; fg: string }> = {
  open: { bg: '#DCFCE7', fg: '#14532D' },
  soon: { bg: '#FEF3C7', fg: '#78350F' },
  closed: { bg: '#E2E8F0', fg: '#334155' },
  sold_out: { bg: '#FEE2E2', fg: '#7F1D1D' },
  unknown: { bg: '#E2E8F0', fg: '#334155' },
};
