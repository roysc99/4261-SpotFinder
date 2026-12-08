import { FieldValue } from 'firebase-admin/firestore';
import { serialize } from '../../utils/firestore.js';
import { normalizeUsername, text } from '../../utils/validation.js';

export function createUsersService(db) {
  const userRef = (uid) => db.collection('users').doc(uid);

  async function ensureProfile(user) {
    const ref = userRef(user.uid);
    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) {
        transaction.create(ref, {
          displayName: user.name?.trim().slice(0, 60) || 'SpotFinder member',
          username: null,
          photoIndexVersion: 1,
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
    const profile = serialize(snapshot);
    return {
      id: profile.id, uid: user.uid, displayName: profile.displayName, username: profile.username ?? null, email: user.email || '',
      createdAt: profile.createdAt, updatedAt: profile.updatedAt,
      stats: { reviews: reviews.data().count, bookmarks: bookmarks.data().count, reports: reports.data().count },
    };
  }

  async function updateProfile(user, body = {}) {
    const displayName = text(body.displayName, 'Name', 60);
    const username = normalizeUsername(body.username);
    const ref = await ensureProfile(user);
    const matchingUsers = db.collection('users').where('username', '==', username).limit(2);
    await db.runTransaction(async (transaction) => {
      const [, matches] = await Promise.all([transaction.get(ref), transaction.get(matchingUsers)]);
      if (matches.docs.some((doc) => doc.id !== user.uid)) {
        throw Object.assign(new Error('That username is already taken. Choose another one.'), { status: 409 });
      }
      transaction.update(ref, { displayName, username, bio: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
    });
    return getProfile(user);
  }

  return { ensureProfile, getProfile, updateProfile };
}
