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
      ...serialize(snapshot), uid: user.uid, username: snapshot.data().username ?? null, email: user.email || '',
      stats: { reviews: reviews.data().count, bookmarks: bookmarks.data().count, reports: reports.data().count },
    };
  }

  async function updateProfile(user, body = {}) {
    const displayName = text(body.displayName, 'Name', 60);
    const username = normalizeUsername(body.username);
    const bio = text(body.bio, 'Bio', 280, true);
    const ref = await ensureProfile(user);
    const usernameRef = db.collection('usernames').doc(username);
    await db.runTransaction(async (transaction) => {
      const [profile, claim] = await Promise.all([transaction.get(ref), transaction.get(usernameRef)]);
      if (claim.exists && claim.data().userId !== user.uid) {
        throw Object.assign(new Error('That username is already taken. Choose another one.'), { status: 409 });
      }
      const previousUsername = profile.data().username;
      const previousRef = previousUsername && previousUsername !== username ? db.collection('usernames').doc(previousUsername) : null;
      const previousClaim = previousRef ? await transaction.get(previousRef) : null;
      transaction.set(usernameRef, { userId: user.uid });
      transaction.update(ref, { displayName, username, bio, updatedAt: FieldValue.serverTimestamp() });
      if (previousRef && previousClaim?.data()?.userId === user.uid) transaction.delete(previousRef);
    });
    return getProfile(user);
  }

  return { ensureProfile, getProfile, updateProfile };
}
