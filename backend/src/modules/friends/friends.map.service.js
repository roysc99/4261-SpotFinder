import { queryPlaceDetails } from "../../integrations/google/google.client.js";
import { acceptedFriendIds } from "./friends.service.js";

const hasCoordinates = (place) =>
  Number.isFinite(place.latitude) &&
  Math.abs(place.latitude) <= 90 &&
  Number.isFinite(place.longitude) &&
  Math.abs(place.longitude) <= 180;

export function createFriendsMapService(db, lookupPlace = queryPlaceDetails) {
  async function fillPlaceDetails(place, ref) {
    if (hasCoordinates(place)) return;
    try {
      const details = await lookupPlace(place.id);
      const metadata = {
        placeId: place.id,
        placeName: details.displayName?.text || place.name,
        category: details.primaryType || place.category,
        formattedAddress: details.formattedAddress || "",
        googleMapsUrl: details.googleMapsUri || "",
        latitude: details.location?.latitude ?? null,
        longitude: details.location?.longitude ?? null,
      };
      if (!hasCoordinates(metadata)) {
        place.locationUnavailable = true;
        return;
      }
      Object.assign(place, {
        name: metadata.placeName,
        category: metadata.category,
        formattedAddress: metadata.formattedAddress,
        googleMapsUrl: metadata.googleMapsUrl,
        latitude: metadata.latitude,
        longitude: metadata.longitude,
      });
      await ref.set(metadata, { merge: true });
    } catch {
      place.locationUnavailable = !hasCoordinates(place);
    }
  }

  async function listRatedPlaces(uid) {
    const friendIds = await acceptedFriendIds(db, uid);
    if (!friendIds.size) return [];
    const [profiles, snapshot] = await Promise.all([
      db.getAll(...[...friendIds].map((id) => db.collection("users").doc(id))),
      db.collectionGroup("reviews").get(),
    ]);
    const authors = new Map(
      profiles.map((doc) => [
        doc.id,
        {
          userId: doc.id,
          displayName: doc.data()?.displayName || "SpotFinder member",
          username: doc.data()?.username ?? null,
        },
      ]),
    );
    const grouped = new Map();
    for (const doc of snapshot.docs) {
      const review = doc.data();
      if (!doc.ref.path.startsWith("places/") || !friendIds.has(review.userId))
        continue;
      if (!["public", "friends"].includes(review.visibility)) continue;
      if (!grouped.has(review.placeId)) {
        grouped.set(review.placeId, {
          id: review.placeId,
          name: review.placeName,
          friends: [],
        });
      }
      grouped.get(review.placeId).friends.push(authors.get(review.userId));
    }
    const rated = [...grouped.values()];
    if (!rated.length) return [];
    const refs = rated.map(({ id }) => db.collection("places").doc(id));
    const saved = await db.getAll(...refs);
    const places = rated.map((place, index) => {
      const metadata = saved[index].data() || {};
      return {
        ...place,
        category: metadata.category || "place",
        formattedAddress: metadata.formattedAddress || "",
        googleMapsUrl: metadata.googleMapsUrl || "",
        latitude: metadata.latitude ?? null,
        longitude: metadata.longitude ?? null,
        locationUnavailable: false,
      };
    });
    await Promise.all(
      places.map((place, index) => fillPlaceDetails(place, refs[index])),
    );
    return places.sort((a, b) => a.name.localeCompare(b.name));
  }

  return { listRatedPlaces };
}
