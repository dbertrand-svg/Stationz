/**
 * Feature flags V1. Tout est désactivé : le code est préparé mais invisible.
 * Passer un flag à `true` n'active que l'UI/stubs correspondants (pas de back-end en V1).
 */
export const features = {
  /** Comptes utilisateurs (Supabase Auth) */
  accounts: false,
  /** Favoris (nécessite accounts) */
  favorites: false,
  /** Alertes nouvelles courses / ouverture d'inscriptions (nécessite accounts) */
  alerts: false,
  /** Emplacements publicitaires "Sponsorisé" */
  ads: false,
  /** Offre premium */
  premium: false,
} as const;

export type FeatureName = keyof typeof features;
