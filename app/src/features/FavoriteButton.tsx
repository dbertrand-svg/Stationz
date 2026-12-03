import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { features } from '@/config/features';
import { colors } from '@/theme/theme';

/**
 * Préparé pour V2 (comptes + favoris). Retourne null tant que les flags sont à false.
 * TODO V2 : brancher sur Supabase (table favorites) via src/api/favorites.ts.
 */
export function FavoriteButton({ raceId: _raceId }: { raceId: string }) {
  const { t } = useTranslation();
  if (!features.accounts || !features.favorites) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('detail.favorite')} onPress={() => {}}>
      <Ionicons name="heart-outline" size={26} color={colors.primary} />
    </Pressable>
  );
}
