import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { typeThemes, radius } from '@/theme/theme';
import type { RaceType } from '@/types/race';

export function TypeBadge({ type, size = 'md' }: { type: RaceType; size?: 'sm' | 'md' }) {
  const { t } = useTranslation();
  const th = typeThemes[type];
  const small = size === 'sm';
  return (
    <View style={[styles.badge, { backgroundColor: th.solid }, small && styles.small]}>
      <Ionicons name={th.icon} size={small ? 12 : 14} color="#fff" />
      <Text style={[styles.text, small && { fontSize: 11 }]}>{t(`types.${type}`)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  small: { paddingHorizontal: 8, paddingVertical: 3 },
  text: { color: '#fff', fontWeight: '800', fontSize: 12, letterSpacing: 0.3, textTransform: 'uppercase' },
});
