import { FieldValue } from 'firebase-admin/firestore';
import { serialize } from '../../utils/firestore.js';
import { text } from '../../utils/validation.js';

export function createUsersService(db) {
  const userRef = (uid) => db.collection('users').doc(uid);

  async function ensureProfile(user) {
    const ref = userRef(user.uid);
    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) {
        transaction.create(ref, {
          displayName: user.name?.trim().slice(0, 60) || 'SpotFinder member',
          bio: '',
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    });
    return ref;
  }

  async function getProfile(user) {
    const ref = await ensureProfile(user);
    const [snapshot, reviews, bookmarks, reports] = await Promise.all([
      ref.get(),
      ref.collection('reviews').count().get(),
      ref.collection('bookmarks').count().get(),
      ref.collection('reports').count().get(),
    ]);
    return {
      ...serialize(snapshot), uid: user.uid, email: user.email || '',
      stats: { reviews: reviews.data().count, bookmarks: bookmarks.data().count, reports: reports.data().count },
    };
  }

  async function updateProfile(user, body = {}) {
    const displayName = text(body.displayName, 'Name', 60);
    const bio = text(body.bio, 'Bio', 280, true);
    const ref = await ensureProfile(user);
    await ref.update({ displayName, bio, updatedAt: FieldValue.serverTimestamp() });
    return getProfile(user);
  }

  return { ensureProfile, getProfile, updateProfile };
}
