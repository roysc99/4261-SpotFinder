import { acceptedFriendIds } from './friends.service.js';

const CATEGORIES = ['seating', 'outlets', 'wifi', 'quietness'];
const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const isRating = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 5;
const count = (value) => Number.isInteger(value) && value > 0 ? value : 0;
const iso = (value) => value?.toDate?.().toISOString() ?? null;

export function createFriendsFeedService(db) {
  async function getFeed(uid) {
    const friendIds = [...await acceptedFriendIds(db, uid)].filter((id) => id !== uid);
    if (!friendIds.length) return { friendCount: 0, picks: [], activity: [] };
    const [profiles, histories] = await Promise.all([
      db.getAll(...friendIds.map((id) => db.collection('users').doc(id))),
      Promise.all(friendIds.map((id) => db.collection('users').doc(id).collection('reviews').orderBy('createdAt', 'desc').limit(30).get())),
    ]);
    const authors = new Map(friendIds.map((id, index) => [id, {
      userId: id, displayName: profiles[index].data()?.displayName || 'SpotFinder member', username: profiles[index].data()?.username ?? null,
    }]));
    const sources = histories.flatMap((snapshot, index) => snapshot.docs.map((doc) => ({
      placeId: doc.id, author: authors.get(friendIds[index]),
      ref: db.collection('places').doc(doc.id).collection('reviews').doc(friendIds[index]),
    })));
    if (!sources.length) return { friendCount: friendIds.length, picks: [], activity: [] };
    const canonical = await db.getAll(...sources.map(({ ref }) => ref));
    const reviews = canonical.flatMap((doc, index) => {
      if (!doc.exists) return [];
      const review = doc.data();
      if (review.visibility !== undefined && !['public', 'friends'].includes(review.visibility)) return [];
      const ratings = Object.fromEntries(CATEGORIES.map((key) => [key, isRating(review.ratings?.[key]) ? review.ratings[key] : null]));
      const values = Object.values(ratings).filter((value) => value !== null);
      const overall = values.length ? average(values) : isRating(review.rating) ? review.rating : null;
      return [{
        id: `${sources[index].placeId}:${sources[index].author.userId}`,
        placeId: sources[index].placeId, placeName: review.placeName || 'Study spot', author: sources[index].author,
        ratings, overall, visibility: review.visibility ?? 'public', createdAt: iso(review.createdAt), updatedAt: iso(review.updatedAt),
        social: { likeCount: count(review.likeCount), commentCount: count(review.commentCount), likedByMe: false },
        ref: sources[index].ref,
      }];
    }).sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));

    const grouped = new Map();
    for (const review of reviews) {
      let pick = grouped.get(review.placeId);
      if (!pick) {
        pick = { placeId: review.placeId, placeName: review.placeName, friends: [], scores: { overall: [], seating: [], outlets: [], wifi: [], quietness: [] } };
        grouped.set(review.placeId, pick);
      }
      pick.friends.push(review.author);
      if (review.overall !== null) pick.scores.overall.push(review.overall);
      for (const key of CATEGORIES) if (review.ratings[key] !== null) pick.scores[key].push(review.ratings[key]);
    }
    const picks = [...grouped.values()].map(({ scores, ...pick }) => ({ ...pick,
      ratingSummary: { ...Object.fromEntries(Object.entries(scores).map(([key, values]) => [key, average(values)])), reviewCount: pick.friends.length },
    }));
    const latest = reviews.slice(0, 50);
    const likes = latest.length ? await db.getAll(...latest.map(({ ref }) => ref.collection('likes').doc(uid))) : [];
    const activity = latest.map(({ ref, ...review }, index) => ({ ...review, social: { ...review.social, likedByMe: likes[index].exists } }));
    return { friendCount: friendIds.length, picks, activity };
  }

  return { getFeed };
}
