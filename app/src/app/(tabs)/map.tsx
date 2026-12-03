import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import RaceMap from '@/components/RaceMap';
import { Screen } from '@/components/Screen';
import { useRaces } from '@/hooks/useRaces';
import { useSearch } from '@/state/SearchContext';
import { colors, radius } from '@/theme/theme';

export default function MapScreen() {
  const { t } = useTranslation();
  const { filters, activeCount } = useSearch();
  const { races, loading } = useRaces(filters);
  const user = typeof filters.lat === 'number' && typeof filters.lng === 'number' ? { lat: filters.lat, lng: filters.lng } : null;

  return (
    <Screen>
      <View style={styles.fill}>
        <RaceMap races={races} userLocation={user} />
        <View style={styles.top} pointerEvents="box-none">
          <View style={styles.pill}>
            <Text style={styles.pillText}>
              {loading ? t('common.loading') : races.length === 0 ? t('map.empty') : t('home.results', { count: races.length })}
            </Text>
          </View>
          <Pressable onPress={() => router.push('/filters')} accessibilityRole="button" accessibilityLabel={t('nav.filters')} style={styles.filterBtn}>
            <Ionicons name="options" size={20} color="#fff" />
            <Text style={styles.filterText}>
              {t('nav.filters')}
              {activeCount > 0 ? ` (${activeCount})` : ''}
            </Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 1000 },
  pill: { backgroundColor: 'rgba(255,255,255,0.95)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
  pillText: { fontWeight: '800', color: colors.text },
  filterBtn: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill },
  filterText: { color: '#fff', fontWeight: '800' },
});
