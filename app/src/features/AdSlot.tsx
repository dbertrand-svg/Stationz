import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { features } from '@/config/features';
import { colors, radius } from '@/theme/theme';

/**
 * Emplacement publicitaire (préparé, désactivé en V1). Toujours étiqueté "Sponsorisé".
 * TODO : brancher le fournisseur de pub choisi (consentement RGPD requis).
 */
export function AdSlot() {
  const { t } = useTranslation();
  if (!features.ads) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.label}>{t('detail.sponsored')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, borderRadius: radius.md, padding: 16, alignItems: 'center' },
  label: { color: colors.textMuted, fontWeight: '700', fontSize: 12, textTransform: 'uppercase' },
});
