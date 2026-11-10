import { queryPlaceDetails } from '../../integrations/google/google.client.js';
import { acceptedFriendIds } from './friends.service.js';

const hasCoordinates = (place) => typeof place.latitude === 'number' && Number.isFinite(place.latitude) && Math.abs(place.latitude) <= 90
  && typeof place.longitude === 'number' && Number.isFinite(place.longitude) && Math.abs(place.longitude) <= 180;
const isRating = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 5;

export function createFriendsMapService(db, lookupPlace = queryPlaceDetails) {
  async function listRatedPlaces(uid) {
    const friendIds = [...await acceptedFriendIds(db, uid)].filter((id) => id !== uid);
    if (!friendIds.length) return [];
    const [profiles, histories] = await Promise.all([
      db.getAll(...friendIds.map((id) => db.collection('users').doc(id))),
      Promise.all(friendIds.map((id) => db.collection('users').doc(id).collection('reviews').get())),
    ]);
    const authors = new Map(friendIds.map((id, index) => [id, {
      userId: id, displayName: profiles[index].data()?.displayName || 'SpotFinder member', username: profiles[index].data()?.username ?? null,
    }]));
    const sources = histories.flatMap((snapshot, index) => snapshot.docs.map((doc) => ({
      placeId: doc.id, author: authors.get(friendIds[index]),
      ref: db.collection('places').doc(doc.id).collection('reviews').doc(friendIds[index]),
    })));
    if (!sources.length) return [];
    const reviews = await db.getAll(...sources.map(({ ref }) => ref));
    const grouped = new Map();
    reviews.forEach((doc, index) => {
      if (!doc.exists) return;
      const review = doc.data();
      if (review.visibility !== undefined && !['public', 'friends'].includes(review.visibility)) return;
      if (!isRating(review.rating) && !['seating', 'outlets', 'wifi', 'quietness'].some((key) => isRating(review.ratings?.[key]))) return;
      const { placeId, author } = sources[index];
      if (!grouped.has(placeId)) grouped.set(placeId, { id: placeId, name: review.placeName || 'Study spot', friends: [] });
      grouped.get(placeId).friends.push(author);
    });
    const rated = [...grouped.values()];
    if (!rated.length) return [];
    const refs = rated.map(({ id }) => db.collection('places').doc(id));
    const saved = await db.getAll(...refs);
    const places = rated.map((place, index) => {
      const metadata = saved[index].data() || {};
      return { ...place, category: metadata.category || 'place', formattedAddress: metadata.formattedAddress || '',
        googleMapsUrl: metadata.googleMapsUrl || '', latitude: metadata.latitude ?? null, longitude: metadata.longitude ?? null,
        locationUnavailable: false };
    });
    const missing = places.map((place, index) => ({ place, ref: refs[index] })).filter(({ place }) => !hasCoordinates(place));
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(5, missing.length) }, async () => {
      while (next < missing.length) {
        const { place, ref } = missing[next++];
        try {
          const details = await lookupPlace(place.id);
          const metadata = { placeId: place.id, placeName: details.displayName?.text || place.name,
            category: details.primaryType || place.category, formattedAddress: details.formattedAddress || '',
            googleMapsUrl: details.googleMapsUri || '', latitude: details.location?.latitude ?? null, longitude: details.location?.longitude ?? null };
          if (!hasCoordinates(metadata)) { place.locationUnavailable = true; continue; }
          Object.assign(place, { name: metadata.placeName, category: metadata.category, formattedAddress: metadata.formattedAddress,
            googleMapsUrl: metadata.googleMapsUrl, latitude: metadata.latitude, longitude: metadata.longitude });
          await ref.set(metadata, { merge: true });
        } catch { place.locationUnavailable = !hasCoordinates(place); }
      }
    }));
    return places.sort((a, b) => a.name.localeCompare(b.name));
  }

  return { listRatedPlaces };
}
