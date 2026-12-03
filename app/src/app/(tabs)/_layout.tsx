import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { colors } from '@/theme/theme';
import { GradientHeaderBg } from '@/components/GradientHeaderBg';

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        headerBackground: GradientHeaderBg,
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '900', fontSize: 22, letterSpacing: 0.5 },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.home'),
          headerTitle: t('common.appName'),
          tabBarIcon: ({ color, size }) => <Ionicons name="list" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: t('nav.map'),
          headerTitle: t('map.title'),
          tabBarIcon: ({ color, size }) => <Ionicons name="map" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="about"
        options={{
          title: t('nav.about'),
          headerTitle: t('about.title'),
          tabBarIcon: ({ color, size }) => <Ionicons name="information-circle" color={color as string} size={size} />,
        }}
      />
    </Tabs>
  );
}
