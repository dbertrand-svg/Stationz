import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getAdminRace, saveRace } from '@/api/admin';
import { AdminField, adminStyles } from '@/components/AdminField';
import { Chip } from '@/components/Chip';
import { GradientButton } from '@/components/GradientButton';
import { Screen } from '@/components/Screen';
import {
  CATEGORY_OPTIONS,
  MANUAL_SOURCE,
  STATUS_OPTIONS,
  emptyForm,
  formToRow,
  raceToForm,
  validateForm,
  withPrecision,
  type RaceForm,
} from '@/lib/adminForm';
import { RACE_TYPES, colors } from '@/theme/theme';
import type { RaceFormat } from '@/types/race';

const FORMATS: RaceFormat[] = ['solo', 'duo', 'relay'];

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export default function AdminEditScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const [form, setForm] = useState<RaceForm>(emptyForm);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (isNew) return;
    let cancelled = false;
    void getAdminRace(id)
      .then((r) => {
        if (cancelled) return;
        if (!r) setLoadError(t('admin.edit.notFound'));
        else if (r.source !== MANUAL_SOURCE) setLoadError(t('admin.edit.readOnly'));
        else setForm(raceToForm(r));
      })
      .catch((e: Error) => !cancelled && setLoadError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id, isNew, t]);

  const errors = useMemo(() => validateForm(form), [form]);
  const shown = submitted ? errors : {};
  const set = (p: Partial<RaceForm>) => setForm((f) => ({ ...f, ...p }));
  const month = form.date_precision === 'month';
  const categoryOptions = [...CATEGORY_OPTIONS, ...form.categories.filter((c) => !CATEGORY_OPTIONS.includes(c))];

  const onSave = async () => {
    setSubmitted(true);
    setSaveError(null);
    if (Object.keys(errors).length > 0) return;
    setSaving(true);
    try {
      await saveRace(formToRow(form), isNew ? undefined : id);
      router.replace('/admin');
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const openMap = () => {
    const query = encodeURIComponent([form.city, form.country_code].filter(Boolean).join(', '));
    void Linking.openURL(`https://www.openstreetmap.org/search?query=${query}`);
  };

  if (loading) {
    return (
      <Screen>
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      </Screen>
    );
  }
  if (loadError) {
    return (
      <Screen>
        <View style={styles.content}>
          <Text style={styles.error} accessibilityRole="alert">
            {loadError}
          </Text>
          <GradientButton label={t('common.back')} onPress={() => router.replace('/admin')} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: isNew ? t('admin.edit.titleNew') : t('admin.edit.title') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={adminStyles.card}>
          <Text style={adminStyles.h2}>{t('admin.form.general')}</Text>
          <AdminField label={t('admin.form.name')} value={form.name} onChangeText={(v) => set({ name: v })} error={shown.name} />
          <Text style={styles.label}>{t('admin.form.type')}</Text>
          <View style={adminStyles.row}>
            {RACE_TYPES.map((rt) => (
              <Chip key={rt} label={t(`types.${rt}`)} selected={form.race_type === rt} onPress={() => set({ race_type: rt })} />
            ))}
          </View>
          <AdminField label={t('admin.form.organizer')} value={form.organizer} onChangeText={(v) => set({ organizer: v })} />
        </View>

        <View style={adminStyles.card}>
          <Text style={adminStyles.h2}>{t('admin.form.dates')}</Text>
          <Text style={styles.label}>{t('admin.form.precision')}</Text>
          <View style={adminStyles.row}>
            <Chip label={t('admin.form.precisionDay')} selected={!month} onPress={() => setForm((f) => withPrecision(f, 'day'))} />
            <Chip label={t('admin.form.precisionMonth')} selected={month} onPress={() => setForm((f) => withPrecision(f, 'month'))} />
          </View>
          <View style={adminStyles.row}>
            <AdminField
              label={month ? t('admin.form.month') : t('admin.form.startDate')}
              placeholder={month ? '2027-03' : '2027-03-20'}
              value={form.start_date}
              onChangeText={(v) => set({ start_date: v })}
              autoCapitalize="none"
              error={shown.start_date}
            />
            {!month ? (
              <AdminField
                label={t('admin.form.endDate')}
                placeholder="2027-03-21"
                value={form.end_date}
                onChangeText={(v) => set({ end_date: v })}
                autoCapitalize="none"
                error={shown.end_date}
              />
            ) : null}
          </View>
          {month ? <Text style={adminStyles.muted}>{t('admin.form.monthHint')}</Text> : null}
        </View>

        <View style={adminStyles.card}>
          <Text style={adminStyles.h2}>{t('admin.form.place')}</Text>
          <AdminField label={t('admin.form.venue')} value={form.venue} onChangeText={(v) => set({ venue: v })} />
          <View style={adminStyles.row}>
            <AdminField label={t('admin.form.city')} value={form.city} onChangeText={(v) => set({ city: v })} error={shown.city} />
            <AdminField label={t('admin.form.region')} value={form.region} onChangeText={(v) => set({ region: v })} />
            <AdminField
              label={t('admin.form.country')}
              value={form.country_code}
              onChangeText={(v) => set({ country_code: v.toUpperCase() })}
              maxLength={2}
              autoCapitalize="characters"
              placeholder="FR"
              error={shown.country_code}
            />
          </View>
          <View style={adminStyles.row}>
            <AdminField
              label={t('admin.form.lat')}
              value={form.lat}
              onChangeText={(v) => set({ lat: v })}
              keyboardType="numbers-and-punctuation"
              placeholder="43.6047"
              error={shown.lat}
            />
            <AdminField
              label={t('admin.form.lng')}
              value={form.lng}
              onChangeText={(v) => set({ lng: v })}
              keyboardType="numbers-and-punctuation"
              placeholder="1.4442"
              error={shown.lng}
            />
          </View>
          <Pressable accessibilityRole="link" onPress={openMap} disabled={!form.city.trim()} style={[adminStyles.smallBtn, !form.city.trim() && { opacity: 0.5 }]}>
            <Text style={adminStyles.smallBtnText}>{t('admin.form.findCoords')}</Text>
          </Pressable>
          <Text style={adminStyles.muted}>{t('admin.form.coordsHint')}</Text>
        </View>

        <View style={adminStyles.card}>
          <Text style={adminStyles.h2}>{t('admin.form.formatsCategories')}</Text>
          <Text style={styles.label}>{t('admin.form.formats')}</Text>
          <View style={adminStyles.row}>
            {FORMATS.map((f) => (
              <Chip key={f} label={t(`formats.${f}`)} selected={form.formats.includes(f)} onPress={() => set({ formats: toggle(form.formats, f) })} />
            ))}
          </View>
          <Text style={styles.label}>{t('admin.form.categories')}</Text>
          <View style={adminStyles.row}>
            {categoryOptions.map((c) => (
              <Chip
                key={c}
                label={t(`categories.${c}`, { defaultValue: c })}
                selected={form.categories.includes(c)}
                onPress={() => set({ categories: toggle(form.categories, c) })}
              />
            ))}
          </View>
        </View>

        <View style={adminStyles.card}>
          <Text style={adminStyles.h2}>{t('admin.form.pricing')}</Text>
          <View style={adminStyles.row}>
            <AdminField label={t('admin.form.priceMin')} value={form.price_min} onChangeText={(v) => set({ price_min: v })} keyboardType="decimal-pad" error={shown.price_min} />
            <AdminField label={t('admin.form.priceMax')} value={form.price_max} onChangeText={(v) => set({ price_max: v })} keyboardType="decimal-pad" error={shown.price_max} />
            <AdminField
              label={t('admin.form.currency')}
              value={form.currency}
              onChangeText={(v) => set({ currency: v.toUpperCase() })}
              maxLength={3}
              autoCapitalize="characters"
              error={shown.currency}
            />
          </View>
        </View>

        <View style={adminStyles.card}>
          <Text style={adminStyles.h2}>{t('admin.form.registration')}</Text>
          <AdminField
            label={t('admin.form.registrationUrl')}
            value={form.registration_url}
            onChangeText={(v) => set({ registration_url: v })}
            autoCapitalize="none"
            keyboardType="url"
            placeholder="https://"
            error={shown.registration_url}
          />
          <Text style={styles.label}>{t('admin.form.registrationStatus')}</Text>
          <View style={adminStyles.row}>
            {STATUS_OPTIONS.map((s) => (
              <Chip key={s} label={t(`status.${s}`)} selected={form.registration_status === s} onPress={() => set({ registration_status: s })} />
            ))}
          </View>
          <AdminField
            label={t('admin.form.sourceUrl')}
            hint={t('admin.form.sourceUrlHint')}
            value={form.source_url}
            onChangeText={(v) => set({ source_url: v })}
            autoCapitalize="none"
            keyboardType="url"
            placeholder="https://"
            error={shown.source_url}
          />
          <AdminField
            label={t('admin.form.imageUrl')}
            hint={t('admin.form.imageUrlHint')}
            value={form.image_url}
            onChangeText={(v) => set({ image_url: v })}
            autoCapitalize="none"
            keyboardType="url"
            placeholder="https://"
            error={shown.image_url}
          />
        </View>

        <View style={adminStyles.card}>
          <Text style={adminStyles.h2}>{t('admin.form.descriptions')}</Text>
          <AdminField label={t('admin.form.descriptionFr')} value={form.description_fr} onChangeText={(v) => set({ description_fr: v })} multiline />
          <AdminField label={t('admin.form.descriptionEn')} value={form.description_en} onChangeText={(v) => set({ description_en: v })} multiline />
          <View style={styles.switchRow}>
            <Switch
              value={form.is_sponsored}
              onValueChange={(v) => set({ is_sponsored: v })}
              accessibilityLabel={t('admin.form.sponsored')}
            />
            <Text style={styles.label}>{t('admin.form.sponsored')}</Text>
          </View>
        </View>

        {submitted && Object.keys(errors).length > 0 ? (
          <Text style={styles.error} accessibilityRole="alert">
            {t('admin.form.fixErrors', { count: Object.keys(errors).length })}
          </Text>
        ) : null}
        {saveError ? (
          <Text style={styles.error} accessibilityRole="alert">
            {saveError}
          </Text>
        ) : null}
        <GradientButton label={t('admin.form.save')} loading={saving} onPress={() => void onSave()} />
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.cancel}>
          <Text style={adminStyles.smallBtnText}>{t('admin.cancel')}</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 64 },
  label: { fontWeight: '800', color: colors.text, fontSize: 14 },
  error: { color: colors.danger, fontWeight: '800' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cancel: { alignItems: 'center', padding: 12 },
});
