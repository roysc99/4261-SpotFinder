import { FieldValue } from 'firebase-admin/firestore';
import { serialize } from '../../utils/firestore.js';
import { badRequest, text, validId } from '../../utils/validation.js';

const count = (value) => Number.isInteger(value) && value > 0 ? value : 0;
const authorInfo = (userId, profile) => ({ userId, displayName: profile?.displayName || 'SpotFinder member', username: profile?.username ?? null });

export function createReviewInteractionsService(db, users) {
  const reviewRef = (placeId, reviewerId) => {
    validId(placeId); validId(reviewerId);
    return db.collection('places').doc(placeId).collection('reviews').doc(reviewerId);
  };
  const social = (review, likedByMe) => ({ likeCount: count(review.likeCount), commentCount: count(review.commentCount), likedByMe });

  async function requireAccess(transaction, uid, placeId, reviewerId) {
    const ref = reviewRef(placeId, reviewerId);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || snapshot.data().deleting) throw Object.assign(new Error('This review is no longer available.'), { status: 404 });
    const review = snapshot.data();
    if (review.visibility === undefined || review.visibility === 'public') return { ref, review };
    if (review.visibility === 'friends') {
      if (uid === reviewerId) return { ref, review };
      const [own, other] = await Promise.all([
        transaction.get(db.collection('users').doc(uid).collection('friends').doc(reviewerId)),
        transaction.get(db.collection('users').doc(reviewerId).collection('friends').doc(uid)),
      ]);
      if (own.data()?.status === 'accepted' && other.data()?.status === 'accepted') return { ref, review };
    }
    throw Object.assign(new Error('This review is shared with friends only.'), { status: 403 });
  }

  async function getSocial(uid, placeId, reviewerId) {
    return db.runTransaction(async (transaction) => {
      const { ref, review } = await requireAccess(transaction, uid, placeId, reviewerId);
      const like = await transaction.get(ref.collection('likes').doc(uid));
      return social(review, like.exists);
    });
  }

  async function setLike(uid, placeId, reviewerId, liked) {
    return db.runTransaction(async (transaction) => {
      const { ref, review } = await requireAccess(transaction, uid, placeId, reviewerId);
      const likeRef = ref.collection('likes').doc(uid);
      const existing = await transaction.get(likeRef);
      const result = social(review, liked);
      if (liked !== existing.exists) {
        result.likeCount = Math.max(0, result.likeCount + (liked ? 1 : -1));
        if (liked) transaction.set(likeRef, { userId: uid, createdAt: FieldValue.serverTimestamp() });
        else transaction.delete(likeRef);
        transaction.update(ref, { likeCount: result.likeCount });
      }
      return result;
    });
  }

  async function listComments(uid, placeId, reviewerId, after) {
    const stats = await getSocial(uid, placeId, reviewerId);
    const comments = reviewRef(placeId, reviewerId).collection('comments');
    let query = comments.orderBy('createdAt', 'desc').limit(11);
    if (after !== undefined) {
      validId(after);
      const cursor = await comments.doc(after).get();
      if (!cursor.exists) throw badRequest('Comments have changed. Reopen the comments to refresh them.');
      query = query.startAfter(cursor);
    }
    const snapshot = await query.get();
    const page = snapshot.docs.slice(0, 10);
    const authorIds = [...new Set(page.map((doc) => doc.data().userId))];
    const profiles = authorIds.length ? await db.getAll(...authorIds.map((id) => db.collection('users').doc(id))) : [];
    const authors = new Map(authorIds.map((id, index) => [id, authorInfo(id, profiles[index].data())]));
    return {
      social: stats,
      comments: page.map((doc) => {
        const comment = serialize(doc);
        return { id: comment.id, userId: comment.userId, text: comment.text, createdAt: comment.createdAt,
          author: authors.get(comment.userId), canDelete: comment.userId === uid || reviewerId === uid };
      }),
      nextCursor: snapshot.docs.length > 10 ? page.at(-1).id : null,
    };
  }

  async function addComment(user, placeId, reviewerId, body = {}) {
    const commentText = text(body.text, 'Comment', 500);
    const profileRef = await users.ensureProfile(user);
    const ref = reviewRef(placeId, reviewerId);
    const commentRef = ref.collection('comments').doc();
    let author;
    const stats = await db.runTransaction(async (transaction) => {
      const { review } = await requireAccess(transaction, user.uid, placeId, reviewerId);
      const [profile, like] = await Promise.all([transaction.get(profileRef), transaction.get(ref.collection('likes').doc(user.uid))]);
      author = authorInfo(user.uid, profile.data());
      const result = { ...social(review, like.exists), commentCount: count(review.commentCount) + 1 };
      transaction.set(commentRef, { userId: user.uid, text: commentText, createdAt: FieldValue.serverTimestamp() });
      transaction.update(ref, { commentCount: result.commentCount });
      return result;
    });
    const comment = serialize(await commentRef.get());
    return { social: stats, comment: { id: comment.id, userId: user.uid, text: commentText, createdAt: comment.createdAt, author, canDelete: true } };
  }

  async function deleteComment(uid, placeId, reviewerId, commentId) {
    validId(commentId);
    return db.runTransaction(async (transaction) => {
      const { ref, review } = await requireAccess(transaction, uid, placeId, reviewerId);
      const commentRef = ref.collection('comments').doc(commentId);
      const [comment, like] = await Promise.all([transaction.get(commentRef), transaction.get(ref.collection('likes').doc(uid))]);
      const result = social(review, like.exists);
      if (!comment.exists) return result;
      if (comment.data().userId !== uid && reviewerId !== uid) throw Object.assign(new Error('You can only delete your own comments.'), { status: 403 });
      result.commentCount = Math.max(0, result.commentCount - 1);
      transaction.delete(commentRef);
      transaction.update(ref, { commentCount: result.commentCount });
      return result;
    });
  }

  return { getSocial, setLike, listComments, addComment, deleteComment };
}
