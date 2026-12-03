import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '@/i18n';
import { loadStoredLanguage } from '@/i18n';
import { SearchProvider } from '@/state/SearchContext';
import { GradientHeaderBg } from '@/components/GradientHeaderBg';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { t } = useTranslation();
  const [fontsLoaded, fontError] = useFonts(Ionicons.font);

  useEffect(() => {
    void loadStoredLanguage();
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <SearchProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerBackground: GradientHeaderBg,
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: '900' },
            headerBackButtonDisplayMode: 'minimal',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="admin" options={{ headerShown: false }} />
          <Stack.Screen name="race/[slug]" options={{ title: '' }} />
          <Stack.Screen name="filters" options={{ title: t('filters.title'), presentation: 'modal' }} />
        </Stack>
      </SearchProvider>
    </SafeAreaProvider>
  );
}
