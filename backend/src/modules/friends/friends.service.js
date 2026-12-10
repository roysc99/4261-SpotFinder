import { FieldValue } from 'firebase-admin/firestore';
import { badRequest, normalizeUsername } from '../../utils/validation.js';

const connections = (db, uid) => db.collection('users').doc(uid).collection('friends');

export async function acceptedFriendIds(db, uid) {
  if (!uid) return new Set();
  const snapshot = await connections(db, uid).where('status', '==', 'accepted').get();
  return new Set(snapshot.docs.map((doc) => doc.id));
}

export function createFriendsService(db, users) {
  async function searchUsers(uid, value) {
    if (typeof value !== 'string') throw badRequest('Enter a username to search.');
    const prefix = value.trim().replace(/^@/, '').toLowerCase();
    if (!prefix) return [];
    if (!/^[a-z0-9_]{1,20}$/.test(prefix)) throw badRequest('Search usernames using letters, numbers, or underscores.');
    const snapshot = await db.collection('users').orderBy('username')
      .startAt(prefix).endAt(`${prefix}\uf8ff`).limit(21).get();
    return snapshot.docs.filter((doc) => doc.id !== uid).slice(0, 20).map((doc) => ({
      userId: doc.id, displayName: doc.data().displayName || 'SpotFinder member', username: doc.data().username,
    }));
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
    const profiles = await db.getAll(...snapshot.docs.map((doc) => db.collection('users').doc(doc.id)));
    snapshot.docs.forEach((doc, index) => {
      if (!profiles[index].exists) return;
      const data = doc.data();
      const profile = profiles[index].data();
      const friend = {
        userId: doc.id,
        displayName: profile.displayName || 'SpotFinder member',
        username: profile.username ?? null,
      };
      if (data.status === 'accepted') result.friends.push(friend);
      else if (data.status === 'pending') {
        if (data.requestedBy === uid) result.outgoing.push(friend);
        else if (data.requestedBy === doc.id) result.incoming.push(friend);
      }
    });
    for (const list of Object.values(result)) list.sort((a, b) => a.displayName.localeCompare(b.displayName));
    return result;
  }

  async function sendRequest(user, body = {}) {
    const username = normalizeUsername(body.username);
    const matches = await db.collection('users').where('username', '==', username).limit(1).get();
    const recipientId = matches.docs[0]?.id;
    if (!recipientId) {
      throw Object.assign(new Error('No SpotFinder account found with that username.'), { status: 404 });
    }
    const [own, other] = refs(user.uid, recipientId);
    await users.ensureProfile(user);
    await db.runTransaction(async (transaction) => {
      const existing = await transaction.get(own);
      if (existing.exists) {
        throw Object.assign(new Error('A connection with this person already exists.'), { status: 409 });
      }
      const data = { status: 'pending', requestedBy: user.uid, createdAt: FieldValue.serverTimestamp() };
      transaction.set(own, data);
      transaction.set(other, data);
    });
  }

  async function acceptRequest(uid, otherId) {
    const [own, other] = refs(uid, otherId);
    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(own);
      const request = snapshot.data();
      if (request?.status !== 'pending' || request.requestedBy !== otherId) {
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
