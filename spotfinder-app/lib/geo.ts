export type Coords = { latitude: number; longitude: number };

// Haversine distance in meters
export function distanceMeters(a: Coords, b: Coords) {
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

/** The closest item within `radiusMeters` of `position`, or null. */
export function nearestWithin<T extends Coords>(
  position: Coords | null,
  items: T[],
  radiusMeters: number
): T | null {
  if (!position) return null;
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const item of items) {
    const d = distanceMeters(position, item);
    if (d <= radiusMeters && d < bestDistance) {
      best = item;
      bestDistance = d;
    }
  }
  return best;
}
