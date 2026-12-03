import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Chip } from '@/components/Chip';
import { RaceCard } from '@/components/RaceCard';
import { Screen } from '@/components/Screen';
import { hasSupabase } from '@/config/env';
import { useRaces } from '@/hooks/useRaces';
import { useSearch } from '@/state/SearchContext';
import { RACE_TYPES, colors, radius, typeThemes } from '@/theme/theme';
import type { RaceType } from '@/types/race';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { filters, patch, reset, activeCount } = useSearch();
  const { races, loading, error, reload } = useRaces(filters);

  const toggleType = (type: RaceType) => {
    const current = filters.types ?? [];
    const next = current.includes(type) ? current.filter((x) => x !== type) : [...current, type];
    patch({ types: next.length ? next : undefined });
  };

  const header = (
    <View style={styles.header}>
      <Text style={styles.tagline}>{t('home.tagline')}</Text>
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <TextInput
            style={styles.input}
            value={filters.q ?? ''}
            onChangeText={(q) => patch({ q: q || undefined })}
            placeholder={t('home.searchPlaceholder')}
            placeholderTextColor="#64748B"
            accessibilityLabel={t('home.searchLabel')}
            returnKeyType="search"
            autoCorrect={false}
          />
          {filters.q ? (
            <Pressable onPress={() => patch({ q: undefined })} accessibilityRole="button" accessibilityLabel={t('common.reset')}>
              <Ionicons name="close-circle" size={20} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          onPress={() => router.push('/filters')}
          accessibilityRole="button"
          accessibilityLabel={t('nav.filters')}
          style={styles.filterBtn}
        >
          <Ionicons name="options" size={22} color="#fff" />
          {activeCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{activeCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <FlatList
        horizontal
        data={RACE_TYPES}
        keyExtractor={(x) => x}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        ListHeaderComponent={
          <Chip label={t('common.all')} selected={!filters.types?.length} onPress={() => patch({ types: undefined })} />
        }
        renderItem={({ item }) => (
          <Chip
            label={t(`types.${item}`)}
            selected={filters.types?.includes(item)}
            gradient={typeThemes[item].gradient}
            onPress={() => toggleType(item)}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ width: 8 }} />}
      />

      {!hasSupabase ? <Text style={styles.demo}>{t('common.demoData')}</Text> : null}
      <Text style={styles.section}>
        {t('home.upcoming')} · {t('home.results', { count: races.length })}
      </Text>
    </View>
  );

  return (
    <Screen>
      <FlatList
        data={races}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => <RaceCard race={item} />}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={{ marginTop: 32 }} color={colors.primary} accessibilityLabel={t('common.loading')} />
          ) : error ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{t('home.error')}</Text>
              <Chip label={t('common.retry')} onPress={reload} selected />
            </View>
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{t('home.empty')}</Text>
              <Text style={styles.emptyHint}>{t('home.emptyHint')}</Text>
              <Chip label={t('home.clearFilters')} onPress={reset} selected />
            </View>
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 40 },
  header: { gap: 12, marginBottom: 16 },
  tagline: { fontSize: 26, fontWeight: '900', color: colors.text, lineHeight: 30 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    height: 50,
  },
  input: { flex: 1, fontSize: 16, color: colors.text, height: '100%' },
  filterBtn: { width: 50, height: 50, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: '#0F172A', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  chips: { paddingVertical: 2 },
  demo: { fontSize: 12, color: '#78350F', backgroundColor: '#FEF3C7', padding: 8, borderRadius: radius.sm, overflow: 'hidden' },
  section: { fontSize: 14, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6 },
  empty: { alignItems: 'center', gap: 10, marginTop: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center' },
  emptyHint: { color: colors.textMuted, textAlign: 'center' },
});
