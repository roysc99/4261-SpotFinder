import { useMemo } from 'react';

import type { LocatedPlace, Place } from '@/data/places';

/** Select places with valid coordinates supplied by the backend. */
export function usePlaceLocations(places: Place[]) {
  const located = useMemo(
    () => places.filter((place): place is LocatedPlace =>
      typeof place.latitude === 'number' &&
      Number.isFinite(place.latitude) &&
      Math.abs(place.latitude) <= 90 &&
      typeof place.longitude === 'number' &&
      Number.isFinite(place.longitude) &&
      Math.abs(place.longitude) <= 180
    ),
    [places]
  );

  const missing = places.length - located.length;
  const error = missing > 0
    ? `Coordinates are unavailable for ${missing} place(s).`
    : null;

  return { places: located, loading: false, error };
}
