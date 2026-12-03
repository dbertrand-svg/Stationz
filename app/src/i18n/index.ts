import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import fr from './locales/fr.json';

export const SUPPORTED_LANGUAGES = ['fr', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export type LanguagePreference = Language | 'auto';

const STORAGE_KEY = 'stationz.language';

export function detectDeviceLanguage(): Language {
  try {
    const code = getLocales()[0]?.languageCode?.toLowerCase();
    if (code === 'fr') return 'fr';
  } catch {
    // ignore : on retombe sur l'anglais
  }
  return 'en';
}

void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: detectDeviceLanguage(),
  fallbackLng: 'en',
  supportedLngs: [...SUPPORTED_LANGUAGES],
  interpolation: { escapeValue: false },
});

/** Applique la préférence enregistrée (si elle existe). À appeler au démarrage. */
export async function loadStoredLanguage(): Promise<void> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (stored === 'fr' || stored === 'en') await i18n.changeLanguage(stored);
  } catch {
    // stockage indisponible : on garde la langue de l'appareil
  }
}

export async function setLanguagePreference(pref: LanguagePreference): Promise<void> {
  try {
    if (pref === 'auto') await AsyncStorage.removeItem(STORAGE_KEY);
    else await AsyncStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // non bloquant
  }
  await i18n.changeLanguage(pref === 'auto' ? detectDeviceLanguage() : pref);
}

export async function getLanguagePreference(): Promise<LanguagePreference> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (stored === 'fr' || stored === 'en') return stored;
  } catch {
    // ignore
  }
  return 'auto';
}

export default i18n;
