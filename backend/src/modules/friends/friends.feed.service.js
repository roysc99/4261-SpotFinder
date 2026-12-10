import { acceptedFriendIds } from "./friends.service.js";
import { serialize } from "../../utils/firestore.js";

const CATEGORIES = ["seating", "outlets", "wifi", "quietness"];

export function createFriendsFeedService(db) {
  async function getFeed(uid) {
    const friendIds = await acceptedFriendIds(db, uid);
    if (!friendIds.size) return { friendCount: 0, picks: [], activity: [] };

    const [profiles, snapshot] = await Promise.all([
      db.getAll(...[...friendIds].map((id) => db.collection("users").doc(id))),
      db.collectionGroup("reviews").get(),
    ]);
    const authors = new Map(
      profiles.map((doc) => {
        const profile = doc.data();
        return [
          doc.id,
          {
            userId: doc.id,
            displayName: profile?.displayName || "SpotFinder member",
            username: profile?.username ?? null,
          },
        ];
      }),
    );

    const activity = [];
    const likeRefs = [];
    for (const doc of snapshot.docs) {
      const review = doc.data();
      if (!doc.ref.path.startsWith("places/") || !friendIds.has(review.userId))
        continue;
      if (!["public", "friends"].includes(review.visibility)) continue;

      const values = CATEGORIES.map((key) => review.ratings[key]);
      activity.push({
        ...serialize(doc),
        id: `${review.placeId}:${review.userId}`,
        author: authors.get(review.userId),
        overall:
          values.reduce((sum, value) => sum + value, 0) / CATEGORIES.length,
        social: {
          likeCount: review.likeCount ?? 0,
          commentCount: review.commentCount ?? 0,
          likedByMe: false,
        },
      });
      likeRefs.push(doc.ref.collection("likes").doc(uid));
    }

    const likes = likeRefs.length ? await db.getAll(...likeRefs) : [];
    activity.forEach((review, index) => {
      review.social.likedByMe = likes[index].exists;
    });
    activity.sort(
      (a, b) =>
        new Date(b.updatedAt || b.createdAt || 0) -
        new Date(a.updatedAt || a.createdAt || 0),
    );

    const picks = [...new Set(activity.map((review) => review.placeId))].map(
      (placeId) => {
        const reviews = activity.filter((review) => review.placeId === placeId);
        const ratingSummary = { reviewCount: reviews.length };
        for (const key of ["overall", ...CATEGORIES]) {
          const scores = reviews.map((review) =>
            key === "overall" ? review.overall : review.ratings[key],
          );
          ratingSummary[key] =
            scores.reduce((sum, value) => sum + value, 0) / scores.length;
        }
        return {
          placeId,
          placeName: reviews[0].placeName,
          friends: reviews.map((review) => review.author),
          ratingSummary,
        };
      },
    );
    return { friendCount: friendIds.size, picks, activity };
  }

  return { getFeed };
}
