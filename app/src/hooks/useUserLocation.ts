import * as Location from 'expo-location';
import { useCallback, useState } from 'react';

export type LocationResult =
  | { ok: true; lat: number; lng: number }
  | { ok: false; reason: 'denied' | 'error' };

export function useUserLocation() {
  const [loading, setLoading] = useState(false);

  const locate = useCallback(async (): Promise<LocationResult> => {
    setLoading(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return { ok: false, reason: 'denied' };
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return { ok: true, lat: pos.coords.latitude, lng: pos.coords.longitude };
    } catch {
      return { ok: false, reason: 'error' };
    } finally {
      setLoading(false);
    }
  }, []);

  return { locate, loading };
}
