import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

import type { Coords } from '@/lib/geo';

export function useUserLocation() {
  const [position, setPosition] = useState<Coords | null>(null);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');

  useEffect(() => {
    let cancelled = false;
    let subscription: Location.LocationSubscription | undefined;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (status !== 'granted') {
        setPermission('denied');
        return;
      }
      setPermission('granted');

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 20,
          timeInterval: 15000,
        },
        (loc) =>
          setPosition({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          })
      );
      if (cancelled) subscription.remove();
    })();

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, []);

  return { position, permission };
}
