import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, { Callout, Marker, UrlTile, type Region } from 'react-native-maps';
import { useTranslation } from 'react-i18next';
import { typeThemes } from '@/theme/theme';
import type { Race } from '@/types/race';

const FRANCE: Region = { latitude: 46.6, longitude: 2.5, latitudeDelta: 12, longitudeDelta: 12 };

/** Carte native : Apple Plans (iOS) ; tuiles OpenStreetMap sur Android (aucune clé Google requise). */
export default function RaceMap({ races, userLocation }: { races: Race[]; userLocation?: { lat: number; lng: number } | null }) {
  const { t } = useTranslation();
  const ref = useRef<MapView>(null);
  const points = useMemo(() => races.map((r) => ({ latitude: r.lat, longitude: r.lng })), [races]);

  useEffect(() => {
    if (!ref.current || points.length === 0) return;
    const coords = userLocation ? [...points, { latitude: userLocation.lat, longitude: userLocation.lng }] : points;
    const timer = setTimeout(
      () => ref.current?.fitToCoordinates(coords, { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true }),
      300,
    );
    return () => clearTimeout(timer);
  }, [points, userLocation]);

  const android = Platform.OS === 'android';
  return (
    <View style={styles.fill}>
      <MapView
        ref={ref}
        style={styles.fill}
        initialRegion={FRANCE}
        mapType={android ? 'none' : 'standard'}
        showsUserLocation={!!userLocation}
      >
        {android ? (
          <UrlTile urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maximumZ={19} flipY={false} />
        ) : null}
        {races.map((r) => (
          <Marker
            key={r.id}
            coordinate={{ latitude: r.lat, longitude: r.lng }}
            pinColor={typeThemes[r.race_type].solid}
            title={r.name}
            description={`${r.city}, ${r.country_code}`}
            onCalloutPress={() => router.push({ pathname: '/race/[slug]', params: { slug: r.slug } })}
          >
            <Callout>
              <View style={styles.callout}>
                <Text style={styles.calloutTitle}>{r.name}</Text>
                <Text>{r.city}</Text>
                <Text style={styles.calloutLink}>{t('map.viewRace')}</Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>
      <View style={styles.attribution} pointerEvents="none">
        <Text style={styles.attrText}>{t('map.attribution')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  callout: { minWidth: 160, padding: 4 },
  calloutTitle: { fontWeight: '800', marginBottom: 2 },
  calloutLink: { color: '#9A3412', fontWeight: '700', marginTop: 4 },
  attribution: { position: 'absolute', right: 6, bottom: 6, backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  attrText: { fontSize: 10, color: '#334155' },
});
