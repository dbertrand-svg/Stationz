import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius } from '@/theme/theme';

interface Props {
  label: string;
  selected?: boolean;
  onPress: () => void;
  /** Dégradé affiché quand sélectionné (défaut : couleur primaire). */
  gradient?: readonly [string, string];
}

export function Chip({ label, selected, onPress, gradient }: Props) {
  const colorsPair = gradient ?? ([colors.primary, colors.primaryDark] as const);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [styles.wrap, pressed && { opacity: 0.8 }]}
    >
      {selected ? (
        <LinearGradient colors={[...colorsPair]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.chip}>
          <Text style={[styles.text, { color: '#fff' }]}>{label}</Text>
        </LinearGradient>
      ) : (
        <Text style={[styles.chip, styles.idle, styles.text]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.pill },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  idle: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, color: colors.text },
  text: { fontWeight: '700', fontSize: 14 },
});
