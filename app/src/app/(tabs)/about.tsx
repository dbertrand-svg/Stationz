import Constants from 'expo-constants';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { getLanguagePreference, setLanguagePreference, type LanguagePreference } from '@/i18n';
import { colors, radius } from '@/theme/theme';

export default function AboutScreen() {
  const { t } = useTranslation();
  const [pref, setPref] = useState<LanguagePreference>('auto');

  useEffect(() => {
    void getLanguagePreference().then(setPref);
  }, []);

  const choose = (p: LanguagePreference) => {
    setPref(p);
    void setLanguagePreference(p);
  };
  const email = t('about.contactEmail');

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.intro}>{t('about.intro')}</Text>

        <View style={styles.card}>
          <Text style={styles.title}>{t('about.languageTitle')}</Text>
          <View style={styles.row}>
            <Chip label={t('about.languageAuto')} selected={pref === 'auto'} onPress={() => choose('auto')} />
            <Chip label={t('about.languageFr')} selected={pref === 'fr'} onPress={() => choose('fr')} />
            <Chip label={t('about.languageEn')} selected={pref === 'en'} onPress={() => choose('en')} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">
            {t('about.legalTitle')}
          </Text>
          <Text style={styles.body}>{t('about.trademark')}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">
            {t('about.sourcesTitle')}
          </Text>
          <Text style={styles.body}>{t('about.sources')}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">
            {t('about.contactTitle')}
          </Text>
          <Text style={styles.body}>{t('about.contact')}</Text>
          <Pressable onPress={() => void Linking.openURL(`mailto:${email}`)} accessibilityRole="link">
            <Text style={styles.link}>{email}</Text>
          </Pressable>
        </View>

        <Text style={styles.version}>{t('about.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  intro: { fontSize: 18, lineHeight: 26, fontWeight: '700', color: colors.text },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.border },
  title: { fontSize: 16, fontWeight: '900', color: colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  body: { fontSize: 15, lineHeight: 22, color: colors.text },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  link: { color: colors.primaryDark, fontWeight: '800', fontSize: 16, textDecorationLine: 'underline' },
  version: { textAlign: 'center', color: colors.textMuted, fontSize: 12 },
});
