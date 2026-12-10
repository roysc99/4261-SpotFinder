import { FieldValue } from 'firebase-admin/firestore';
import { serialize } from '../../utils/firestore.js';
import { badRequest, text, validId } from '../../utils/validation.js';
import { acceptedFriendIds } from '../friends/friends.service.js';

export function createReviewsService(db, users) {
  const userReviews = (uid) => db.collection('users').doc(uid).collection('reviews');
  const pendingDeletes = new Map();

  function deleteReview(uid, placeId) {
    validId(placeId);
    const key = JSON.stringify([uid, placeId]);
    if (!pendingDeletes.has(key)) {
      const operation = removeReviewData(uid, placeId).finally(() => pendingDeletes.delete(key));
      pendingDeletes.set(key, operation);
    }
    return pendingDeletes.get(key);
  }

  async function removeReviewData(uid, placeId) {
    const ownRef = userReviews(uid).doc(placeId);
    const placeReviewRef = db.collection('places').doc(placeId).collection('reviews').doc(uid);
    // Block edits, likes, and comments while the review is being removed.
    await db.runTransaction(async (transaction) => {
      await transaction.get(placeReviewRef);
      transaction.set(placeReviewRef, { deleting: true, visibility: 'deleted' }, { merge: true });
    });
    await db.recursiveDelete(placeReviewRef.collection('likes'));
    await db.recursiveDelete(placeReviewRef.collection('comments'));
    const batch = db.batch();
    batch.delete(ownRef);
    batch.delete(placeReviewRef);
    await batch.commit();
  }

  async function listUserReviews(uid) {
    const snapshot = await userReviews(uid).orderBy('createdAt', 'desc').limit(100).get();
    if (!snapshot.docs.length) return [];
    const refs = snapshot.docs.map((doc) => db.collection('places').doc(doc.id).collection('reviews').doc(uid));
    const [reviews, likes] = await Promise.all([
      db.getAll(...refs),
      db.getAll(...refs.map((ref) => ref.collection('likes').doc(uid))),
    ]);
    return snapshot.docs.map((doc, index) => ({
      ...serialize(doc),
      social: {
        likeCount: reviews[index].data()?.likeCount ?? 0,
        commentCount: reviews[index].data()?.commentCount ?? 0,
        likedByMe: likes[index].exists,
      },
    }));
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
        throw badRequest('Rate every category with a whole number from 1 to 5.');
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
      const [existing, author, placeReview] = await Promise.all([
        transaction.get(ownRef),
        transaction.get(profile),
        transaction.get(placeReviewRef),
      ]);
      if (placeReview.data()?.deleting) {
        throw Object.assign(new Error('This review is being deleted. Try again shortly.'), { status: 409 });
      }
      const review = {
        userId: user.uid,
        placeId,
        placeName,
        ratings,
        notes,
        visibility: body.visibility,
        authorName: author.data().displayName,
        createdAt: existing.exists ? existing.data().createdAt : FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      transaction.set(place, { placeId, placeName }, { merge: true });
      transaction.set(ownRef, review);
      transaction.set(placeReviewRef, {
        ...review,
        likeCount: placeReview.data()?.likeCount ?? 0,
        commentCount: placeReview.data()?.commentCount ?? 0,
      });
    });
    return serialize(await ownRef.get());
  }

  async function listPlaceReviews(placeId, viewerId, audience) {
    validId(placeId);
    if (audience !== undefined && !['public', 'friends'].includes(audience)) {
      throw badRequest('Review audience must be public or friends.');
    }
    const friendIds = await acceptedFriendIds(db, viewerId);
    const snapshot = await db.collection('places').doc(placeId).collection('reviews')
      .orderBy('createdAt', 'desc').get();
    const reviews = [];
    for (const doc of snapshot.docs) {
      const review = doc.data();
      const isFriend = review.userId !== viewerId && friendIds.has(review.userId);
      const isPublic = review.visibility === 'public';
      const canView = isPublic || (review.visibility === 'friends' && (isFriend || review.userId === viewerId));
      if (!canView) continue;
      if (audience === 'public' && !isPublic) continue;
      if (audience === 'friends' && !isFriend) continue;
      reviews.push({ ...serialize(doc), isFriend });
    }
    return reviews.slice(0, 50);
  }

  return { listUserReviews, getUserReview, saveReview, deleteReview, listPlaceReviews };
}
