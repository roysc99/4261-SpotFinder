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
    if (pendingDeletes.has(key)) return pendingDeletes.get(key);
    const operation = (async () => {
      const ownRef = userReviews(uid).doc(placeId);
      const placeReviewRef = db.collection('places').doc(placeId).collection('reviews').doc(uid);
      // Block new interactions and edits until the old conversation is removed.
      await db.runTransaction(async (transaction) => {
        await transaction.get(placeReviewRef);
        transaction.set(placeReviewRef, { deleting: true, visibility: 'deleted' }, { merge: true });
      });
      const cleanup = await Promise.allSettled([
        db.recursiveDelete(placeReviewRef.collection('likes')),
        db.recursiveDelete(placeReviewRef.collection('comments')),
      ]);
      const failed = cleanup.find((result) => result.status === 'rejected');
      if (failed) throw failed.reason;
      const batch = db.batch();
      batch.delete(ownRef);
      batch.delete(placeReviewRef);
      await batch.commit();
    })().finally(() => pendingDeletes.delete(key));
    pendingDeletes.set(key, operation);
    return operation;
  }

  async function listUserReviews(uid) {
    const snapshot = await userReviews(uid).orderBy('createdAt', 'desc').limit(100).get();
    if (!snapshot.docs.length) return [];
    const refs = snapshot.docs.map((doc) => db.collection('places').doc(doc.id).collection('reviews').doc(uid));
    const records = await db.getAll(...refs, ...refs.map((ref) => ref.collection('likes').doc(uid)));
    return snapshot.docs.map((doc, index) => ({ ...serialize(doc), social: {
      likeCount: records[index].data()?.likeCount ?? 0,
      commentCount: records[index].data()?.commentCount ?? 0,
      likedByMe: records[refs.length + index].exists,
    } }));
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
      const [existing, author, placeReview] = await Promise.all([transaction.get(ownRef), transaction.get(profile), transaction.get(placeReviewRef)]);
      if (placeReview.data()?.deleting) throw Object.assign(new Error('This review is being deleted. Try again shortly.'), { status: 409 });
      const review = {
        userId: user.uid, placeId, placeName, ratings, notes, visibility: body.visibility,
        authorName: author.data().displayName,
        createdAt: existing.exists ? existing.data().createdAt : FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      transaction.set(place, { placeId, placeName }, { merge: true });
      transaction.set(ownRef, review);
      transaction.set(placeReviewRef, { ...review, likeCount: placeReview.data()?.likeCount ?? 0, commentCount: placeReview.data()?.commentCount ?? 0 });
    });
    return serialize(await ownRef.get());
  }

  async function listPlaceReviews(placeId, viewerId, audience) {
    validId(placeId);
    if (audience !== undefined && !['public', 'friends'].includes(audience)) throw badRequest('Review audience must be public or friends.');
    const friendIds = await acceptedFriendIds(db, viewerId);
    const visible = [];
    let cursor;
    while (visible.length < 50) {
      let query = db.collection('places').doc(placeId).collection('reviews').orderBy('createdAt', 'desc').limit(50);
      if (cursor) query = query.startAfter(cursor);
      const snapshot = await query.get();
      const page = snapshot.docs.map((doc) => {
        const review = serialize(doc);
        const isFriend = review.userId !== viewerId && friendIds.has(review.userId);
        const isOwn = review.userId === viewerId;
        // Reviews created before privacy settings were introduced were public.
        const isPublic = review.visibility === undefined || review.visibility === 'public';
        const allowed = isPublic || (review.visibility === 'friends' && (isFriend || isOwn));
        if (!allowed || (audience === 'public' && !isPublic) || (audience === 'friends' && !isFriend)) return null;
        return { ...review, isFriend };
      });
      visible.push(...page.filter((review) => review !== null));
      if (snapshot.docs.length < 50) break;
      cursor = snapshot.docs.at(-1);
    }
    return visible.slice(0, 50);
  }

  return { listUserReviews, getUserReview, saveReview, deleteReview, listPlaceReviews };
}
