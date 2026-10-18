import { queryPlacesByName } from "../../integrations/google/google.client.js";

export async function findPlacesByName(search) {
  const results = await queryPlacesByName(search);
  const places = new Map();
  for (const place of results) {
    if (!place || typeof place.id !== "string" || !place.id) continue;

    if (places.has(place.id)) continue;
    places.set(place.id, {
      id: place.id,
      name: place.displayName?.text || null,
      category: place.primaryType || "cafe",
      formattedAddress: place.formattedAddress || null,
      googleMapsUrl: place.googleMapsUri || null,
    });
  }
  return [...places.values()];
}
