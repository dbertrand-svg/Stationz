import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Stationz',
  slug: 'stationz',
  scheme: 'stationz',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    // Placeholder : à remplacer par l'identifiant définitif avant la publication App Store.
    bundleIdentifier: 'app.stationz',
    supportsTablet: true,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    // Placeholder : à remplacer par l'identifiant définitif avant la publication Play Store.
    package: 'app.stationz',
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
  },
  web: {
    output: 'single',
    bundler: 'metro',
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-localization',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Stationz utilise votre position pour afficher les courses proches de vous. / Stationz uses your location to show races near you.',
      },
    ],
    [
      'expo-splash-screen',
      { image: './assets/splash-icon.png', imageWidth: 220, backgroundColor: '#C2185B' },
    ],
  ],
  extra: {
    // Renseigner après `eas init` :
    // eas: { projectId: '...' },
  },
};

export default config;
