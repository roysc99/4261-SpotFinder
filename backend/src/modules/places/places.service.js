import {
  queryPlacesByName,
  queryNearbyPlaces,
} from "../../integrations/google/google.client.js";

export async function findPlacesByName(search) {
  const results = await queryPlacesByName(search);
  return formatPlaces(results);
}

export async function findNearbyPlaces(search) {
  const results = await queryNearbyPlaces(search);
  return formatPlaces(results);
}

function formatPlaces(results) {
  const places = new Map();
  const allowedTypes = ["coffee_shop", "cafe", "library", "university"];
  for (const place of results) {
    if (
      !place ||
      typeof place.id !== "string" ||
      !place.id ||
      !allowedTypes.includes(place.primaryType)
    )
      continue;

    if (places.has(place.id)) continue;
    places.set(place.id, {
      id: place.id,
      name: place.displayName?.text || null,
      category: place.primaryType || "cafe",
      formattedAddress: place.formattedAddress || null,
      googleMapsUrl: place.googleMapsUri || null,
      latitude: place.location?.latitude ?? null,
      longitude: place.location?.longitude ?? null,
    });
  }
  return [...places.values()];
}
