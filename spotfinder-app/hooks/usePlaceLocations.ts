import { useEffect, useMemo, useState } from 'react';

import type { LocatedPlace, Place } from '@/data/places';

// Set EXPO_PUBLIC_GOOGLE_MAPS_API_KEY in a .env file at the project root.
// The key needs the "Places API (New)" enabled in Google Cloud.
const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

type Coords = { latitude: number; longitude: number };

// Module-level cache so each place is only looked up once per app session
const cache = new Map<string, Coords>();

async function fetchCoords(placeId: string): Promise<Coords> {
  const cached = cache.get(placeId);
  if (cached) return cached;

  const res = await fetch(
    `https://places.googleapis.com/v1/places/${placeId}?fields=location`,
    { headers: { 'X-Goog-Api-Key': API_KEY ?? '' } }
  );
  if (!res.ok) {
    throw new Error(`Places API returned ${res.status} for ${placeId}`);
  }
  const json = await res.json();
  const coords: Coords = {
    latitude: json.location.latitude,
    longitude: json.location.longitude,
  };
  cache.set(placeId, coords);
  return coords;
}

/**
 * Takes places shaped like Google Places data (no coordinates) and returns
 * them with latitude/longitude filled in, looked up by place ID.
 */
export function usePlaceLocations(places: Place[]) {
  const [coordsById, setCoordsById] = useState<Record<string, Coords>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const missing = places.filter(
      (p) => p.latitude === undefined || p.longitude === undefined
    );

    if (missing.length === 0) {
      setLoading(false);
      return;
    }
    if (!API_KEY) {
      setError('Missing EXPO_PUBLIC_GOOGLE_MAPS_API_KEY in your .env file.');
      setLoading(false);
      return;
    }

    (async () => {
      const results = await Promise.allSettled(
        missing.map(async (p) => [p.id, await fetchCoords(p.id)] as const)
      );
      if (cancelled) return;

      const found: Record<string, Coords> = {};
      let failures = 0;
      for (const r of results) {
        if (r.status === 'fulfilled') found[r.value[0]] = r.value[1];
        else {
          failures += 1;
          console.warn(r.reason);
        }
      }
      setCoordsById(found);
      if (failures > 0) {
        setError(`Couldn't load ${failures} place location(s). Check the console.`);
      }
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [places]);

  const located = useMemo<LocatedPlace[]>(
    () =>
      places.flatMap((p) => {
        const lat = p.latitude ?? coordsById[p.id]?.latitude;
        const lng = p.longitude ?? coordsById[p.id]?.longitude;
        return lat !== undefined && lng !== undefined
          ? [{ ...p, latitude: lat, longitude: lng }]
          : [];
      }),
    [places, coordsById]
  );

  return { places: located, loading, error };
}
