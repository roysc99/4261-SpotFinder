import { FieldValue } from 'firebase-admin/firestore';
import { serialize } from '../../utils/firestore.js';
import { badRequest, text, validId } from '../../utils/validation.js';

export function createReviewsService(db, users) {
  const userReviews = (uid) => db.collection('users').doc(uid).collection('reviews');

  async function listUserReviews(uid) {
    const snapshot = await userReviews(uid).orderBy('createdAt', 'desc').limit(100).get();
    return snapshot.docs.map(serialize);
  }

  async function getUserReview(uid, placeId) {
    validId(placeId);
    const snapshot = await userReviews(uid).doc(placeId).get();
    return snapshot.exists ? serialize(snapshot) : null;
  }

  async function saveReview(user, placeId, body = {}) {
    validId(placeId);
    const placeName = text(body.placeName, 'Place name', 200);
    const notes = text(body.notes, 'Notes', 2000, true);
    const ratings = {};
    for (const category of ['seating', 'outlets', 'wifi', 'quietness']) {
      const value = body.ratings?.[category];
      if (!Number.isInteger(value) || value < 1 || value > 5) {
        throw badRequest(`${category} must be rated with a whole number from 1 to 5.`);
      }
      ratings[category] = value;
    }
    if (!['public', 'friends'].includes(body.visibility)) {
      throw badRequest('Review visibility must be public or friends.');
    }
    const profile = await users.ensureProfile(user);
    const ownRef = userReviews(user.uid).doc(placeId);
    const place = db.collection('places').doc(placeId);
    const placeReviewRef = place.collection('reviews').doc(user.uid);
    await db.runTransaction(async (transaction) => {
      const [existing, author] = await Promise.all([transaction.get(ownRef), transaction.get(profile)]);
      const review = {
        userId: user.uid, placeId, placeName, ratings, notes, visibility: body.visibility,
        authorName: author.data().displayName,
        createdAt: existing.exists ? existing.data().createdAt : FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      transaction.set(place, { placeId, placeName }, { merge: true });
      transaction.set(ownRef, review);
      transaction.set(placeReviewRef, review);
    });
    return serialize(await ownRef.get());
  }

  async function listPlaceReviews(placeId, viewerId) {
    validId(placeId);
    const visible = [];
    let cursor;
    while (visible.length < 50) {
      let query = db.collection('places').doc(placeId).collection('reviews').orderBy('createdAt', 'desc').limit(50);
      if (cursor) query = query.startAfter(cursor);
      const snapshot = await query.get();
      const page = await Promise.all(snapshot.docs.map(async (doc) => {
        const review = serialize(doc);
        // Reviews created before privacy settings were introduced were public.
        if (review.visibility === undefined || review.visibility === 'public' || review.userId === viewerId) {
          return review;
        }
        if (review.visibility !== 'friends' || !viewerId) return null;
        const [authorFriend, viewerFriend] = await Promise.all([
          db.collection('users').doc(review.userId).collection('friends').doc(viewerId).get(),
          db.collection('users').doc(viewerId).collection('friends').doc(review.userId).get(),
        ]);
        const accepted = authorFriend.data()?.status === 'accepted' && viewerFriend.data()?.status === 'accepted';
        return accepted ? review : null;
      }));
      visible.push(...page.filter((review) => review !== null));
      if (snapshot.docs.length < 50) break;
      cursor = snapshot.docs.at(-1);
    }
    return visible.slice(0, 50);
  }

  return { listUserReviews, getUserReview, saveReview, listPlaceReviews };
}
