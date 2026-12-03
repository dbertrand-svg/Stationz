import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getRaceBySlug } from '@/api/races';
import { GradientButton } from '@/components/GradientButton';
import { Screen } from '@/components/Screen';
import { SponsoredBadge, StatusBadge } from '@/components/StatusBadge';
import { TypeBadge } from '@/components/TypeBadge';
import { AdSlot } from '@/features/AdSlot';
import { FavoriteButton } from '@/features/FavoriteButton';
import { useLocale } from '@/hooks/useLocale';
import { descriptionFor, formatDateRange, formatPriceRange } from '@/lib/format';
import { colors, radius, typeThemes } from '@/theme/theme';
import type { Race } from '@/types/race';

type Load = { state: 'loading' } | { state: 'error' } | { state: 'done'; race: Race | null };

export default function RaceDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t } = useTranslation();
  const { lang, intlLocale } = useLocale();
  const [load, setLoad] = useState<Load>({ state: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'loading' });
    getRaceBySlug(String(slug))
      .then((race) => !cancelled && setLoad({ state: 'done', race }))
      .catch(() => !cancelled && setLoad({ state: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (load.state === 'loading') {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        <ActivityIndicator style={{ marginTop: 48 }} color={colors.primary} accessibilityLabel={t('common.loading')} />
      </Screen>
    );
  }
  if (load.state === 'error' || !load.race) {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        <View style={styles.center}>
          <Text style={styles.notFound}>{load.state === 'error' ? t('home.error') : t('detail.notFound')}</Text>
          <Link href="/" style={styles.link}>
            {t('detail.backHome')}
          </Link>
        </View>
      </Screen>
    );
  }

  const race = load.race;
  const th = typeThemes[race.race_type];
  const price = formatPriceRange(race, intlLocale);
  const description = descriptionFor(race, lang);
  const canRegister = !!race.registration_url;
  const openUrl = (url: string) => {
    if (Platform.OS === 'web') window.open(url, '_blank', 'noopener,noreferrer');
    else void Linking.openURL(url);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: race.name }} />
      <ScrollView contentContainerStyle={styles.content}>
        <LinearGradient colors={[...th.gradient]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <Ionicons name={th.icon} size={180} color="rgba(255,255,255,0.2)" style={styles.heroIcon} />
          <View style={styles.badges}>
            <TypeBadge type={race.race_type} />
            {race.is_sponsored ? <SponsoredBadge /> : null}
          </View>
          <Text style={styles.heroTitle} accessibilityRole="header">
            {race.name}
          </Text>
          <Text style={styles.heroSub}>
            {formatDateRange(race.start_date, race.end_date, intlLocale)}
          </Text>
        </LinearGradient>

        <View style={styles.card}>
          <View style={styles.statusRow}>
            <StatusBadge status={race.registration_status} />
            <FavoriteButton raceId={race.id} />
          </View>

          <Info icon="calendar" label={t('detail.when')} value={formatDateRange(race.start_date, race.end_date, intlLocale)} />
          <Info
            icon="location"
            label={t('detail.where')}
            value={[race.venue, `${race.city}${race.region ? `, ${race.region}` : ''}`, t(`countries.${race.country_code}`, { defaultValue: race.country_code })]
              .filter(Boolean)
              .join('\n')}
          />
          {race.distance_km != null ? <Info icon="navigate" label="" value={t('detail.distance', { km: Math.round(race.distance_km) })} /> : null}
          {race.organizer ? <Info icon="business" label={t('detail.organizer')} value={race.organizer} /> : null}
          <Info
            icon="people"
            label={t('detail.formats')}
            value={race.formats.map((f) => t(`formats.${f}`)).join(' · ') || '—'}
          />
          <Info
            icon="ribbon"
            label={t('detail.categories')}
            value={race.categories.map((c) => t(`categories.${c}`, { defaultValue: c })).join(' · ') || '—'}
          />
          <Info
            icon="pricetag"
            label={t('detail.price')}
            value={price ? `${price}\n${t('detail.pricePerPerson')}` : t('detail.priceUnknown')}
          />

          <Text style={styles.sectionTitle}>{t('detail.about')}</Text>
          <Text style={styles.description}>{description ?? t('detail.noDescription')}</Text>

          <View style={styles.cta}>
            <GradientButton
              label={t('detail.register')}
              disabled={!canRegister}
              onPress={() => race.registration_url && openUrl(race.registration_url)}
            />
            <Text style={styles.hint}>{canRegister ? t('detail.registerHint') : t('detail.registerNoLink')}</Text>
          </View>

          <AdSlot />

          <View style={styles.source}>
            <Text style={styles.sourceText}>{t('detail.source', { source: race.source })}</Text>
            {race.source_url ? (
              <Pressable onPress={() => openUrl(race.source_url as string)} accessibilityRole="link">
                <Text style={styles.link}>{t('detail.sourceLink')}</Text>
              </Pressable>
            ) : null}
            <Text style={styles.disclaimer}>{t('detail.dataDisclaimer')}</Text>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

function Info({ icon, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  return (
    <View style={styles.info}>
      <Ionicons name={icon} size={22} color={colors.primary} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>
        {label ? <Text style={styles.infoLabel}>{label}</Text> : null}
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 48 },
  center: { alignItems: 'center', marginTop: 64, gap: 12 },
  notFound: { fontSize: 20, fontWeight: '800', color: colors.text },
  link: { color: colors.primaryDark, fontWeight: '800', textDecorationLine: 'underline', fontSize: 15 },
  hero: { padding: 20, paddingTop: 28, paddingBottom: 28, gap: 10, overflow: 'hidden', minHeight: 190, justifyContent: 'flex-end' },
  heroIcon: { position: 'absolute', right: -20, top: -10 },
  badges: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  heroTitle: { color: '#fff', fontSize: 32, fontWeight: '900', lineHeight: 36, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 6 },
  heroSub: { color: '#fff', fontSize: 17, fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 4 },
  card: { backgroundColor: colors.surface, margin: 16, marginTop: -16, borderRadius: radius.lg, padding: 18, gap: 16, borderWidth: 1, borderColor: colors.border },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  info: { flexDirection: 'row', gap: 12 },
  infoLabel: { fontSize: 12, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoValue: { fontSize: 16, color: colors.text, fontWeight: '600', lineHeight: 22 },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: colors.text, marginTop: 4 },
  description: { fontSize: 16, lineHeight: 24, color: colors.text },
  cta: { gap: 8 },
  hint: { textAlign: 'center', color: colors.textMuted, fontSize: 13 },
  source: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 6 },
  sourceText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  disclaimer: { color: colors.textMuted, fontSize: 12 },
});
