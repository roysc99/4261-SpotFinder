import * as Location from 'expo-location';
import { useEffect, useMemo, useState } from 'react';

import type { LocatedPlace } from '@/data/places';

type Coords = { latitude: number; longitude: number };

// Haversine distance in meters
function distanceMeters(a: Coords, b: Coords) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Watches the user's location and returns the closest place within
 * `radiusMeters`, or null if they aren't at any of the places.
 */
export function useNearbyPlace(places: LocatedPlace[], radiusMeters = 100) {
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
          distanceInterval: 20, // meters between updates
          timeInterval: 15000, // at most every 15s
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

  const nearby = useMemo(() => {
    if (!position) return null;
    let best: LocatedPlace | null = null;
    let bestDistance = Infinity;
    for (const place of places) {
      const d = distanceMeters(position, place);
      if (d <= radiusMeters && d < bestDistance) {
        best = place;
        bestDistance = d;
      }
    }
    return best;
  }, [position, places, radiusMeters]);

  return { nearby, permission };
}
