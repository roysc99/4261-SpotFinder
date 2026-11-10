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

export async function findTopRatedCafes(search, db) {
  const results = await queryNearbyPlaces({ ...search, primaryTypes: ['cafe', 'coffee_shop'] });
  const cafes = formatPlaces(results).filter((place) => ['cafe', 'coffee_shop'].includes(place.category));
  return Promise.all(cafes.map(async (place) => {
    const snapshot = await db.collection('places').doc(place.id).collection('reviews').get();
    return { ...place, ratingSummary: summarizePublicRatings(snapshot) };
  }));
}

function summarizePublicRatings(snapshot) {
  const categories = ['seating', 'outlets', 'wifi', 'quietness'];
  const scores = { overall: [], seating: [], outlets: [], wifi: [], quietness: [] };
  const isRating = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 5;
  const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  let reviewCount = 0;
  for (const doc of snapshot.docs) {
    const review = doc.data();
    if (review.visibility !== undefined && review.visibility !== 'public') continue;
    reviewCount++;
    const values = [];
    for (const key of categories) {
      const value = review.ratings?.[key];
      if (isRating(value)) {
        scores[key].push(value);
        values.push(value);
      }
    }
    const overall = values.length ? average(values) : isRating(review.rating) ? review.rating : null;
    if (overall !== null) scores.overall.push(overall);
  }
  return { ...Object.fromEntries(Object.entries(scores).map(([key, values]) => [key, average(values)])), reviewCount };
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
