import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/hooks/useLocale';
import { formatPriceRange, formatRaceDate, formatShortDate } from '@/lib/format';
import { colors, radius, typeThemes } from '@/theme/theme';
import type { Race } from '@/types/race';
import { SponsoredBadge, StatusBadge } from './StatusBadge';
import { TypeBadge } from './TypeBadge';

export function RaceCard({ race }: { race: Race }) {
  const { t } = useTranslation();
  const { intlLocale } = useLocale();
  const th = typeThemes[race.race_type];
  const { day, month } = formatShortDate(race.start_date, intlLocale);
  const price = formatPriceRange(race, intlLocale);
  const tbc = (date: string) => t('common.dateTbc', { date });
  const dateLabel = formatRaceDate(race, intlLocale, tbc);
  const monthOnly = race.date_precision === 'month';

  return (
    <Link href={{ pathname: '/race/[slug]', params: { slug: race.slug } }} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${race.name}, ${dateLabel}, ${race.city}`}
        style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.99 }] }]}
      >
        <LinearGradient colors={[...th.gradient]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
          <Ionicons name={th.icon} size={96} color="rgba(255,255,255,0.22)" style={styles.bgIcon} />
          <View style={styles.dateBox}>
            <Text style={styles.day}>{monthOnly ? '?' : day}</Text>
            <Text style={styles.month}>{month}</Text>
          </View>
          <View style={styles.headerRight}>
            <TypeBadge type={race.race_type} size="sm" />
            {race.is_sponsored ? <SponsoredBadge /> : null}
          </View>
        </LinearGradient>
        <View style={styles.body}>
          <Text style={styles.name} numberOfLines={2}>
            {race.name}
          </Text>
          {monthOnly ? (
            <View style={styles.row}>
              <Ionicons name="calendar" size={15} color={colors.textMuted} />
              <Text style={styles.meta} numberOfLines={1}>
                {dateLabel}
              </Text>
            </View>
          ) : null}
          <View style={styles.row}>
            <Ionicons name="location" size={15} color={colors.textMuted} />
            <Text style={styles.meta} numberOfLines={1}>
              {race.city}, {race.country_code}
              {race.distance_km != null ? ` · ${t('home.away', { km: Math.round(race.distance_km) })}` : ''}
            </Text>
          </View>
          <View style={styles.footer}>
            <StatusBadge status={race.registration_status} />
            {price ? <Text style={styles.price}>{price}</Text> : null}
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  header: { height: 88, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', overflow: 'hidden' },
  bgIcon: { position: 'absolute', right: -8, bottom: -18 },
  dateBox: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: radius.md,
    width: 58,
    paddingVertical: 6,
    alignItems: 'center',
  },
  day: { fontSize: 24, fontWeight: '900', color: colors.text, lineHeight: 26 },
  month: { fontSize: 12, fontWeight: '800', color: colors.primary, textTransform: 'uppercase' },
  headerRight: { alignItems: 'flex-end', gap: 6 },
  body: { padding: 14, gap: 8 },
  name: { fontSize: 19, fontWeight: '900', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { color: colors.textMuted, fontSize: 14, flexShrink: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, gap: 8 },
  price: { fontWeight: '800', color: colors.text, fontSize: 15 },
});
