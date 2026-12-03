import React from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius } from '@/theme/theme';
import type { FieldError } from '@/lib/adminForm';

export function AdminField({
  label,
  error,
  hint,
  children,
  ...input
}: { label: string; error?: FieldError; hint?: string; children?: React.ReactNode } & TextInputProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children ?? (
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholderTextColor="#94A3B8"
          style={[styles.input, input.multiline && styles.multiline, error && styles.inputError]}
        />
      )}
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {t(`admin.errors.${error.key}`, error.params ?? {})}
        </Text>
      ) : null}
    </View>
  );
}

export const adminStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  h2: { fontSize: 16, fontWeight: '900', color: colors.text },
  muted: { color: colors.textMuted, fontSize: 14 },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  smallBtnText: { fontWeight: '800', color: colors.text, fontSize: 14 },
  dangerText: { color: colors.danger },
});

const styles = StyleSheet.create({
  field: { gap: 4, flex: 1, minWidth: 140 },
  label: { fontWeight: '800', color: colors.text, fontSize: 14 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: '#fff',
    color: colors.text,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  inputError: { borderColor: colors.danger },
  hint: { color: colors.textMuted, fontSize: 12 },
  error: { color: colors.danger, fontSize: 13, fontWeight: '700' },
});
