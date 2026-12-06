import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Coords } from '@/lib/geo';

const LOCATION_REFRESH_TIMEOUT_MS = 20_000;

export function useUserLocation() {
  const [position, setPosition] = useState<Coords | null>(null);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const mounted = useRef(false);
  const latestLocation = useRef<Location.LocationObject | null>(null);

  const updatePosition = useCallback((location: Location.LocationObject): Coords => {
    // A slow one-time request must not overwrite a newer watch update.
    if (!latestLocation.current || location.timestamp >= latestLocation.current.timestamp) {
      latestLocation.current = location;
    }
    const current = {
      latitude: latestLocation.current.coords.latitude,
      longitude: latestLocation.current.coords.longitude,
    };
    setPosition(current);
    return current;
  }, []);

  const refreshPosition = useCallback(async (): Promise<Coords | null> => {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (!mounted.current) return null;
    setPermission(status === 'granted' ? 'granted' : 'denied');
    if (status !== 'granted') {
      latestLocation.current = null;
      setPosition(null);
      return null;
    }
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const location = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(
            () => reject(new Error('Location refresh timed out.')),
            LOCATION_REFRESH_TIMEOUT_MS,
          );
        }),
      ]);
      if (!mounted.current) return null;
      return updatePosition(location);
    } finally {
      clearTimeout(timeout);
    }
  }, [updatePosition]);

  useEffect(() => {
    mounted.current = true;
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
        (loc) => {
          if (!cancelled) updatePosition(loc);
        }
      );
      if (cancelled) subscription.remove();
    })().catch((error) => {
      if (!cancelled) console.warn('Could not watch your location.', error);
    });

    return () => {
      cancelled = true;
      mounted.current = false;
      subscription?.remove();
    };
  }, [updatePosition]);

  return { position, permission, refreshPosition };
}
