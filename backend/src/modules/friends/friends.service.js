import { FieldPath, FieldValue } from 'firebase-admin/firestore';
import { badRequest, normalizeUsername } from '../../utils/validation.js';

const connections = (db, uid) => db.collection('users').doc(uid).collection('friends');

export async function acceptedFriendIds(db, uid) {
  if (!uid) return new Set();
  const snapshot = await connections(db, uid).where('status', '==', 'accepted').get();
  if (!snapshot.docs.length) return new Set();
  const reciprocal = await db.getAll(...snapshot.docs.map((doc) => connections(db, doc.id).doc(uid)));
  return new Set(snapshot.docs.filter((doc, index) => reciprocal[index].data()?.status === 'accepted').map((doc) => doc.id));
}

export function createFriendsService(db, users) {
  async function searchUsers(uid, value) {
    if (typeof value !== 'string') throw badRequest('Enter a username to search.');
    const prefix = value.trim().replace(/^@/, '').toLowerCase();
    if (!prefix) return [];
    if (!/^[a-z0-9_]{1,20}$/.test(prefix)) throw badRequest('Search usernames using letters, numbers, or underscores.');
    const snapshot = await db.collection('usernames').orderBy(FieldPath.documentId())
      .startAt(prefix).endAt(`${prefix}\uf8ff`).limit(20).get();
    const matches = snapshot.docs.filter((doc) => doc.data().userId && doc.data().userId !== uid);
    if (!matches.length) return [];
    const profiles = await db.getAll(...matches.map((doc) => db.collection('users').doc(doc.data().userId)));
    return profiles.flatMap((profile, index) => profile.exists && profile.data().username === matches[index].id
      ? [{ userId: profile.id, displayName: profile.data().displayName || 'SpotFinder member', username: matches[index].id }]
      : []);
  }

  function refs(uid, otherId) {
    if (typeof otherId !== 'string' || !otherId.trim() || otherId.length > 128 || otherId.includes('/') || ['.', '..'].includes(otherId)) {
      throw badRequest('A valid user ID is required.');
    }
    if (uid === otherId) throw badRequest('You cannot add yourself as a friend.');
    return [connections(db, uid).doc(otherId), connections(db, otherId).doc(uid)];
  }

  async function listFriends(uid) {
    const snapshot = await connections(db, uid).get();
    const result = { friends: [], incoming: [], outgoing: [] };
    if (!snapshot.docs.length) return result;
    const [profiles, reciprocal] = await Promise.all([
      db.getAll(...snapshot.docs.map((doc) => db.collection('users').doc(doc.id))),
      db.getAll(...snapshot.docs.map((doc) => connections(db, doc.id).doc(uid))),
    ]);
    snapshot.docs.forEach((doc, index) => {
      if (!profiles[index].exists) return;
      const data = doc.data();
      const reverse = reciprocal[index].data();
      const friend = { userId: doc.id, displayName: profiles[index].data().displayName || 'SpotFinder member', username: profiles[index].data().username ?? null };
      if (data.status === 'accepted' && reverse?.status === 'accepted') result.friends.push(friend);
      else if (data.status === 'pending' && reverse?.status === 'pending' && data.requestedBy === reverse.requestedBy) {
        if (data.requestedBy === uid) result.outgoing.push(friend);
        else if (data.requestedBy === doc.id) result.incoming.push(friend);
      }
    });
    for (const list of Object.values(result)) list.sort((a, b) => a.displayName.localeCompare(b.displayName));
    return result;
  }

  async function sendRequest(user, body = {}) {
    const username = normalizeUsername(body.username);
    const claim = await db.collection('usernames').doc(username).get();
    const recipientId = claim.data()?.userId;
    const notFound = () => Object.assign(new Error('No SpotFinder account found with that username.'), { status: 404 });
    if (!recipientId) throw notFound();
    const [own, other] = refs(user.uid, recipientId);
    await users.ensureProfile(user);
    await db.runTransaction(async (transaction) => {
      const [ownDoc, otherDoc, profile] = await Promise.all([
        transaction.get(own), transaction.get(other), transaction.get(db.collection('users').doc(recipientId)),
      ]);
      if (!profile.exists || profile.data().username !== username) throw notFound();
      if (ownDoc.exists || otherDoc.exists) {
        const existing = ownDoc.data() ?? otherDoc.data();
        const message = existing.status === 'accepted' ? 'You are already friends.'
          : existing.requestedBy === user.uid ? 'You already sent a request to this person.' : 'This person has already sent you a request. Accept it below.';
        throw Object.assign(new Error(message), { status: 409 });
      }
      const data = { status: 'pending', requestedBy: user.uid, createdAt: FieldValue.serverTimestamp() };
      transaction.set(own, data);
      transaction.set(other, data);
    });
  }

  async function acceptRequest(uid, otherId) {
    const [own, other] = refs(uid, otherId);
    await db.runTransaction(async (transaction) => {
      const [ownDoc, otherDoc] = await Promise.all([transaction.get(own), transaction.get(other)]);
      if (![ownDoc, otherDoc].every((doc) => doc.data()?.status === 'pending' && doc.data()?.requestedBy === otherId)) {
        throw badRequest('There is no incoming request from this person.');
      }
      const data = { status: 'accepted', acceptedAt: FieldValue.serverTimestamp() };
      transaction.update(own, data);
      transaction.update(other, data);
    });
  }

  async function removeConnection(uid, otherId) {
    const [own, other] = refs(uid, otherId);
    const batch = db.batch();
    batch.delete(own);
    batch.delete(other);
    await batch.commit();
  }

  return { searchUsers, listFriends, sendRequest, acceptRequest, removeConnection };
}
