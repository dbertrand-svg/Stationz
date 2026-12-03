import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Chip } from '@/components/Chip';
import { GradientButton } from '@/components/GradientButton';
import { Screen } from '@/components/Screen';
import { useUserLocation } from '@/hooks/useUserLocation';
import { isValidISODate } from '@/lib/format';
import { SearchFilters, useSearch } from '@/state/SearchContext';
import { RACE_TYPES, colors, radius, typeThemes } from '@/theme/theme';
import type { RaceFormat, RegistrationStatus } from '@/types/race';

const COUNTRIES = ['FR', 'BE', 'DE', 'ES', 'GB', 'IT', 'NL', 'CH', 'PT', 'AT'];
const FORMATS: RaceFormat[] = ['solo', 'duo', 'relay'];
const CATEGORIES = ['open', 'pro', 'doubles'];
const STATUSES: RegistrationStatus[] = ['open', 'soon', 'closed', 'sold_out'];
const RADII = [25, 50, 100, 200, 500];

function toggle<T>(list: T[] | undefined, item: T): T[] | undefined {
  const cur = list ?? [];
  const next = cur.includes(item) ? cur.filter((x) => x !== item) : [...cur, item];
  return next.length ? next : undefined;
}

export default function FiltersScreen() {
  const { t } = useTranslation();
  const { filters, setFilters } = useSearch();
  const [draft, setDraft] = useState<SearchFilters>(filters);
  const [priceText, setPriceText] = useState(draft.price_max != null ? String(draft.price_max) : '');
  const [locMessage, setLocMessage] = useState<string | null>(null);
  const { locate, loading: locating } = useUserLocation();

  const set = (p: SearchFilters) => setDraft((d) => ({ ...d, ...p }));
  const hasPoint = typeof draft.lat === 'number' && typeof draft.lng === 'number';
  const fromInvalid = !!draft.date_from && !isValidISODate(draft.date_from);
  const toInvalid = !!draft.date_to && !isValidISODate(draft.date_to);

  const onLocate = async () => {
    setLocMessage(null);
    const res = await locate();
    if (res.ok) set({ lat: res.lat, lng: res.lng, radius_km: draft.radius_km ?? 50 });
    else setLocMessage(res.reason === 'denied' ? t('filters.locationDenied') : t('filters.locationError'));
  };

  const onPrice = (txt: string) => {
    const clean = txt.replace(/[^0-9]/g, '');
    setPriceText(clean);
    set({ price_max: clean ? Number(clean) : undefined });
  };

  const apply = () => {
    const next: SearchFilters = { ...draft };
    // Une date invalide est ignorée plutôt que d'envoyer une requête incorrecte.
    if (fromInvalid) delete next.date_from;
    if (toInvalid) delete next.date_to;
    setFilters(next);
    router.back();
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Section title={t('filters.type')}>
          {RACE_TYPES.map((type) => (
            <Chip
              key={type}
              label={t(`types.${type}`)}
              selected={draft.types?.includes(type)}
              gradient={typeThemes[type].gradient}
              onPress={() => set({ types: toggle(draft.types, type) })}
            />
          ))}
        </Section>

        <Section title={t('filters.country')}>
          <Chip label={t('common.all')} selected={!draft.country_code} onPress={() => set({ country_code: undefined })} />
          {COUNTRIES.map((c) => (
            <Chip
              key={c}
              label={t(`countries.${c}`)}
              selected={draft.country_code === c}
              onPress={() => set({ country_code: draft.country_code === c ? undefined : c })}
            />
          ))}
        </Section>

        <View style={styles.block}>
          <Text style={styles.label}>{t('filters.region')}</Text>
          <TextInput
            style={styles.input}
            value={draft.region ?? ''}
            onChangeText={(v) => set({ region: v || undefined })}
            placeholder={t('filters.regionPlaceholder')}
            placeholderTextColor="#64748B"
            accessibilityLabel={t('filters.region')}
          />
          <Text style={styles.label}>{t('filters.city')}</Text>
          <TextInput
            style={styles.input}
            value={draft.city ?? ''}
            onChangeText={(v) => set({ city: v || undefined })}
            placeholder={t('filters.cityPlaceholder')}
            placeholderTextColor="#64748B"
            accessibilityLabel={t('filters.city')}
          />
        </View>

        <Section title={t('filters.aroundMe')}>
          {hasPoint ? (
            <Chip
              label={`${t('filters.locationActive')} · ${t('filters.locationRemove')}`}
              selected
              onPress={() => set({ lat: undefined, lng: undefined, radius_km: undefined })}
            />
          ) : (
            <Chip label={locating ? t('filters.locating') : t('filters.useLocation')} onPress={onLocate} />
          )}
        </Section>
        {locMessage ? <Text style={styles.error}>{locMessage}</Text> : null}
        {hasPoint ? (
          <Section title={t('filters.radius')}>
            {RADII.map((r) => (
              <Chip key={r} label={t('common.km', { count: r })} selected={draft.radius_km === r} onPress={() => set({ radius_km: r })} />
            ))}
          </Section>
        ) : null}

        <View style={styles.block}>
          <Text style={styles.title}>{t('filters.dates')}</Text>
          <View style={styles.dates}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{t('filters.dateFrom')}</Text>
              <TextInput
                style={[styles.input, fromInvalid && styles.inputError]}
                value={draft.date_from ?? ''}
                onChangeText={(v) => set({ date_from: v || undefined })}
                placeholder={t('filters.datePlaceholder')}
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                keyboardType="numbers-and-punctuation"
                maxLength={10}
                accessibilityLabel={t('filters.dateFrom')}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{t('filters.dateTo')}</Text>
              <TextInput
                style={[styles.input, toInvalid && styles.inputError]}
                value={draft.date_to ?? ''}
                onChangeText={(v) => set({ date_to: v || undefined })}
                placeholder={t('filters.datePlaceholder')}
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                keyboardType="numbers-and-punctuation"
                maxLength={10}
                accessibilityLabel={t('filters.dateTo')}
              />
            </View>
          </View>
          {fromInvalid || toInvalid ? <Text style={styles.error}>{t('filters.dateInvalid')}</Text> : null}
        </View>

        <Section title={t('filters.formats')}>
          {FORMATS.map((f) => (
            <Chip key={f} label={t(`formats.${f}`)} selected={draft.formats?.includes(f)} onPress={() => set({ formats: toggle(draft.formats, f) })} />
          ))}
        </Section>

        <Section title={t('filters.categories')}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={t(`categories.${c}`)} selected={draft.categories?.includes(c)} onPress={() => set({ categories: toggle(draft.categories, c) })} />
          ))}
        </Section>

        <View style={styles.block}>
          <Text style={styles.title}>{t('filters.maxPrice')}</Text>
          <View style={styles.priceRow}>
            <TextInput
              style={[styles.input, { width: 120 }]}
              value={priceText}
              onChangeText={onPrice}
              placeholder={t('filters.maxPricePlaceholder')}
              placeholderTextColor="#64748B"
              keyboardType="number-pad"
              accessibilityLabel={t('filters.maxPrice')}
            />
            <Text style={styles.suffix}>{t('filters.maxPriceSuffix')}</Text>
          </View>
        </View>

        <Section title={t('filters.registration')}>
          {STATUSES.map((s) => (
            <Chip
              key={s}
              label={t(`status.${s}`)}
              selected={draft.registration_status?.includes(s)}
              onPress={() => set({ registration_status: toggle(draft.registration_status, s) })}
            />
          ))}
        </Section>

        <View style={styles.actions}>
          <GradientButton label={t('filters.show')} onPress={apply} />
          <Chip
            label={t('common.reset')}
            onPress={() => {
              setDraft({ q: draft.q });
              setPriceText('');
              setLocMessage(null);
            }}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.block}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 8, paddingBottom: 48 },
  block: { gap: 8, marginBottom: 12 },
  title: { fontSize: 16, fontWeight: '900', color: colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  label: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 12, height: 46, fontSize: 16, color: colors.text },
  inputError: { borderColor: colors.danger, borderWidth: 2 },
  error: { color: colors.danger, fontWeight: '700' },
  dates: { flexDirection: 'row', gap: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  suffix: { color: colors.textMuted, fontWeight: '700' },
  actions: { marginTop: 8, gap: 12, alignItems: 'stretch' },
});
