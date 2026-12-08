export type Coords = { latitude: number; longitude: number };

// Haversine distance in meters
export function distanceMeters(a: Coords, b: Coords) {
  const earthRadiusMeters = 6_371_000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDifference = toRadians(b.latitude - a.latitude);
  const longitudeDifference = toRadians(b.longitude - a.longitude);
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) *
      Math.cos(toRadians(b.latitude)) *
      Math.sin(longitudeDifference / 2) ** 2;
  return 2 * earthRadiusMeters * Math.asin(Math.sqrt(haversine));
}

/** The closest item within `radiusMeters` of `position`, or null. */
export function nearestWithin<T extends Coords>(
  position: Coords | null,
  items: T[],
  radiusMeters: number
): T | null {
  if (!position) return null;
  let closest: T | null = null;
  let closestDistance = Infinity;
  for (const item of items) {
    const distance = distanceMeters(position, item);
    if (distance <= radiusMeters && distance < closestDistance) {
      closest = item;
      closestDistance = distance;
    }
  }
  return closest;
}
