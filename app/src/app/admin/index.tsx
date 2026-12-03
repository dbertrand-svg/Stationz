import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { deleteRace, listAdminRaces, signOut, type AdminRace } from '@/api/admin';
import { adminStyles } from '@/components/AdminField';
import { Chip } from '@/components/Chip';
import { GradientButton } from '@/components/GradientButton';
import { Screen } from '@/components/Screen';
import { useLocale } from '@/hooks/useLocale';
import { MANUAL_SOURCE } from '@/lib/adminForm';
import { formatRaceDate } from '@/lib/format';
import { colors, radius } from '@/theme/theme';

export default function AdminListScreen() {
  const { t } = useTranslation();
  const { intlLocale } = useLocale();
  const [q, setQ] = useState('');
  const [includePast, setIncludePast] = useState(false);
  const [rows, setRows] = useState<AdminRace[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRows(await listAdminRaces(q, includePast));
    } catch (e) {
      setError((e as Error).message);
      setRows([]);
    }
  }, [q, includePast]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250); // anti-rebond de la recherche
    return () => clearTimeout(timer);
  }, [load]);

  const remove = async (id: string) => {
    setBusyId(id);
    try {
      await deleteRace(id);
      setConfirmId(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const tbc = (date: string) => t('common.dateTbc', { date });

  return (
    <Screen>
      <FlatList
        data={rows ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <GradientButton label={t('admin.list.new')} onPress={() => router.push('/admin/new')} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t('admin.list.search')}
              accessibilityLabel={t('admin.list.search')}
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              style={styles.search}
            />
            <View style={adminStyles.row}>
              <Chip label={t('admin.list.includePast')} selected={includePast} onPress={() => setIncludePast((v) => !v)} />
              <Pressable onPress={() => void signOut()} accessibilityRole="button" style={adminStyles.smallBtn}>
                <Text style={adminStyles.smallBtnText}>{t('admin.signOut')}</Text>
              </Pressable>
            </View>
            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            {rows === null ? <ActivityIndicator color={colors.primary} /> : null}
          </View>
        }
        ListEmptyComponent={
          <>{rows !== null && !error ? <Text style={adminStyles.muted}>{t('admin.list.empty')}</Text> : null}</>
        }
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item: r }) => {
          const manual = r.source === MANUAL_SOURCE;
          return (
            <View style={adminStyles.card}>
              <View style={styles.rowTop}>
                <Text style={styles.name} numberOfLines={2}>
                  {r.name}
                </Text>
                <Text style={[styles.badge, manual ? styles.badgeManual : styles.badgeAuto]}>{r.source}</Text>
              </View>
              <Text style={adminStyles.muted}>
                {formatRaceDate(r, intlLocale, tbc)} · {r.city}, {r.country_code} · {t(`types.${r.race_type}`)}
              </Text>
              {manual ? (
                confirmId === r.id ? (
                  <View style={adminStyles.row}>
                    <Text style={[adminStyles.smallBtnText, adminStyles.dangerText]}>{t('admin.list.confirmDelete')}</Text>
                    <Pressable
                      accessibilityRole="button"
                      disabled={busyId === r.id}
                      onPress={() => void remove(r.id)}
                      style={[adminStyles.smallBtn, { borderColor: colors.danger }]}
                    >
                      <Text style={[adminStyles.smallBtnText, adminStyles.dangerText]}>{t('admin.list.yesDelete')}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => setConfirmId(null)} style={adminStyles.smallBtn}>
                      <Text style={adminStyles.smallBtnText}>{t('admin.cancel')}</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={adminStyles.row}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push({ pathname: '/admin/[id]', params: { id: r.id } })}
                      style={adminStyles.smallBtn}
                    >
                      <Text style={adminStyles.smallBtnText}>{t('admin.list.edit')}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => setConfirmId(r.id)} style={adminStyles.smallBtn}>
                      <Text style={[adminStyles.smallBtnText, adminStyles.dangerText]}>{t('admin.list.delete')}</Text>
                    </Pressable>
                  </View>
                )
              ) : (
                <Text style={styles.readonly}>{t('admin.list.readOnly')}</Text>
              )}
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 48 },
  header: { gap: 12, marginBottom: 12 },
  search: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: '#fff',
    color: colors.text,
  },
  error: { color: colors.danger, fontWeight: '700' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' },
  name: { fontSize: 17, fontWeight: '900', color: colors.text, flex: 1 },
  badge: { fontSize: 12, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, overflow: 'hidden' },
  badgeManual: { backgroundColor: '#DCFCE7', color: '#14532D' },
  badgeAuto: { backgroundColor: '#E2E8F0', color: '#334155' },
  readonly: { color: colors.textMuted, fontSize: 13, fontStyle: 'italic' },
});
