import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, statusColors } from '@/theme/theme';
import type { RegistrationStatus } from '@/types/race';

export function StatusBadge({ status }: { status: RegistrationStatus }) {
  const { t } = useTranslation();
  const c = statusColors[status];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <View style={[styles.dot, { backgroundColor: c.fg }]} />
      <Text style={[styles.text, { color: c.fg }]}>{t(`status.${status}`)}</Text>
    </View>
  );
}

export function SponsoredBadge() {
  const { t } = useTranslation();
  return (
    <View style={styles.sponsored}>
      <Text style={styles.sponsoredText}>{t('detail.sponsored')}</Text>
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
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontWeight: '700', fontSize: 12 },
  sponsored: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: '#FEF08A',
    borderWidth: 1,
    borderColor: '#A16207',
  },
  sponsoredText: { color: '#713F12', fontWeight: '800', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4 },
});
