import {
  queryPlacesByName,
  queryNearbyPlaces,
} from "../../integrations/google/google.client.js";

const CATEGORIES = ['seating', 'outlets', 'wifi', 'quietness'];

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
    const snapshot = await db.collection('places').doc(place.id).collection('reviews')
      .where('visibility', '==', 'public').get();
    const reviews = snapshot.docs.map((doc) => doc.data());
    const ratingSummary = { reviewCount: reviews.length };
    for (const key of CATEGORIES) {
      ratingSummary[key] = reviews.length
        ? reviews.reduce((sum, review) => sum + review.ratings[key], 0) / reviews.length
        : null;
    }
    ratingSummary.overall = reviews.length
      ? CATEGORIES.reduce((sum, key) => sum + ratingSummary[key], 0) / CATEGORIES.length
      : null;
    return { ...place, ratingSummary };
  }));
}

function formatPlaces(results) {
  const allowedTypes = ["coffee_shop", "cafe", "library", "university"];
  return results
    .filter((place) => allowedTypes.includes(place.primaryType))
    .map((place) => ({
      id: place.id,
      name: place.displayName?.text || null,
      category: place.primaryType,
      formattedAddress: place.formattedAddress || null,
      googleMapsUrl: place.googleMapsUri || null,
      latitude: place.location?.latitude ?? null,
      longitude: place.location?.longitude ?? null,
    }));
}
