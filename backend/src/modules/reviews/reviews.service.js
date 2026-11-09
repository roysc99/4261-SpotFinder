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
    const reviewText = text(body.text, 'Review', 2000);
    if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
      throw badRequest('Rating must be a whole number from 1 to 5.');
    }
    const profile = await users.ensureProfile(user);
    const ownRef = userReviews(user.uid).doc(placeId);
    const place = db.collection('places').doc(placeId);
    const publicRef = place.collection('reviews').doc(user.uid);
    await db.runTransaction(async (transaction) => {
      const [existing, author] = await Promise.all([transaction.get(ownRef), transaction.get(profile)]);
      const review = {
        userId: user.uid, placeId, placeName, rating: body.rating, text: reviewText,
        authorName: author.data().displayName,
        createdAt: existing.exists ? existing.data().createdAt : FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      transaction.set(place, { placeId, placeName }, { merge: true });
      transaction.set(ownRef, review);
      transaction.set(publicRef, review);
    });
    return serialize(await ownRef.get());
  }

  async function listPlaceReviews(placeId) {
    validId(placeId);
    const snapshot = await db.collection('places').doc(placeId).collection('reviews').orderBy('createdAt', 'desc').limit(50).get();
    return snapshot.docs.map(serialize);
  }

  return { listUserReviews, getUserReview, saveReview, listPlaceReviews };
}
