import { FieldValue } from 'firebase-admin/firestore';
import { serialize } from '../../utils/firestore.js';
import { text, validId } from '../../utils/validation.js';

export function createBookmarksService(db) {
  const userBookmarks = (uid) => db.collection('users').doc(uid).collection('bookmarks');

  async function listUserBookmarks(uid) {
    const snapshot = await userBookmarks(uid).orderBy('createdAt', 'desc').limit(100).get();
    return snapshot.docs.map(serialize);
  }

  async function getUserBookmark(uid, placeId) {
    validId(placeId);
    const snapshot = await userBookmarks(uid).doc(placeId).get();
    return snapshot.exists ? serialize(snapshot) : null;
  }

  async function saveBookmark(user, placeId, body = {}) {
    validId(placeId);
    const placeName = text(body.placeName, 'Place name', 200);
    const category = text(body.category, 'Category', 100, true);
    const address = text(body.address, 'Address', 500, true);
    const ref = userBookmarks(user.uid).doc(placeId);
    await db.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      transaction.set(ref, {
        userId: user.uid,
        placeId,
        placeName,
        category,
        address,
        createdAt: existing.exists ? existing.data().createdAt : FieldValue.serverTimestamp(),
      });
    });
    return serialize(await ref.get());
  }

  async function deleteBookmark(user, placeId) {
    validId(placeId);
    await userBookmarks(user.uid).doc(placeId).delete();
  }

  return { listUserBookmarks, getUserBookmark, saveBookmark, deleteBookmark };
}
