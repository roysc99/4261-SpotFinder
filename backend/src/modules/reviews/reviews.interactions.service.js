import { FieldValue } from 'firebase-admin/firestore';
import { serialize } from '../../utils/firestore.js';
import { badRequest, text, validId } from '../../utils/validation.js';

const COMMENT_PAGE_SIZE = 10;
const authorInfo = (userId, profile) => ({
  userId,
  displayName: profile?.displayName || 'SpotFinder member',
  username: profile?.username ?? null,
});

export function createReviewInteractionsService(db, users) {
  const reviewRef = (placeId, reviewerId) => {
    validId(placeId);
    validId(reviewerId);
    return db.collection('places').doc(placeId).collection('reviews').doc(reviewerId);
  };
  const social = (review, likedByMe) => ({
    likeCount: review.likeCount,
    commentCount: review.commentCount,
    likedByMe,
  });

  async function requireAccess(transaction, uid, placeId, reviewerId) {
    const ref = reviewRef(placeId, reviewerId);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists || snapshot.data().deleting) {
      throw Object.assign(new Error('This review is no longer available.'), { status: 404 });
    }
    const review = snapshot.data();
    const isPublic = review.visibility === 'public';
    const isOwn = uid === reviewerId;
    if (isPublic || (review.visibility === 'friends' && isOwn)) return { ref, review };
    if (review.visibility === 'friends') {
      const friendship = await transaction.get(db.collection('users').doc(uid).collection('friends').doc(reviewerId));
      if (friendship.data()?.status === 'accepted') return { ref, review };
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
      if (liked === existing.exists) return result;
      result.likeCount = Math.max(0, result.likeCount + (liked ? 1 : -1));
      if (liked) {
        transaction.set(likeRef, { userId: uid, createdAt: FieldValue.serverTimestamp() });
      } else {
        transaction.delete(likeRef);
      }
      transaction.update(ref, { likeCount: result.likeCount });
      return result;
    });
  }

  async function listComments(uid, placeId, reviewerId, after) {
    const stats = await getSocial(uid, placeId, reviewerId);
    const comments = reviewRef(placeId, reviewerId).collection('comments');
    let query = comments.orderBy('createdAt', 'desc').limit(COMMENT_PAGE_SIZE + 1);
    if (after !== undefined) {
      validId(after);
      const cursor = await comments.doc(after).get();
      if (!cursor.exists) throw badRequest('Please refresh the comments.');
      query = query.startAfter(cursor);
    }
    const snapshot = await query.get();
    const page = snapshot.docs.slice(0, COMMENT_PAGE_SIZE);
    const authorIds = [...new Set(page.map((doc) => doc.data().userId))];
    const profiles = authorIds.length ? await db.getAll(...authorIds.map((id) => db.collection('users').doc(id))) : [];
    const authors = new Map(authorIds.map((id, index) => [id, authorInfo(id, profiles[index].data())]));
    return {
      social: stats,
      comments: page.map((doc) => {
        const comment = serialize(doc);
        return {
          id: comment.id,
          userId: comment.userId,
          text: comment.text,
          createdAt: comment.createdAt,
          author: authors.get(comment.userId),
          canDelete: comment.userId === uid || reviewerId === uid,
        };
      }),
      nextCursor: snapshot.docs.length > COMMENT_PAGE_SIZE ? page.at(-1).id : null,
    };
  }

  async function addComment(user, placeId, reviewerId, body = {}) {
    const commentText = text(body.text, 'Comment', 500);
    const profileRef = await users.ensureProfile(user);
    const ref = reviewRef(placeId, reviewerId);
    const commentRef = ref.collection('comments').doc();
    const { stats, author } = await db.runTransaction(async (transaction) => {
      const { review } = await requireAccess(transaction, user.uid, placeId, reviewerId);
      const [profile, like] = await Promise.all([
        transaction.get(profileRef),
        transaction.get(ref.collection('likes').doc(user.uid)),
      ]);
      const stats = social(review, like.exists);
      stats.commentCount++;
      transaction.set(commentRef, { userId: user.uid, text: commentText, createdAt: FieldValue.serverTimestamp() });
      transaction.update(ref, { commentCount: stats.commentCount });
      return { stats, author: authorInfo(user.uid, profile.data()) };
    });
    const comment = serialize(await commentRef.get());
    return {
      social: stats,
      comment: {
        id: comment.id,
        userId: user.uid,
        text: commentText,
        createdAt: comment.createdAt,
        author,
        canDelete: true,
      },
    };
  }

  async function deleteComment(uid, placeId, reviewerId, commentId) {
    validId(commentId);
    return db.runTransaction(async (transaction) => {
      const { ref, review } = await requireAccess(transaction, uid, placeId, reviewerId);
      const commentRef = ref.collection('comments').doc(commentId);
      const [comment, like] = await Promise.all([
        transaction.get(commentRef),
        transaction.get(ref.collection('likes').doc(uid)),
      ]);
      const result = social(review, like.exists);
      if (!comment.exists) return result;
      const canDelete = comment.data().userId === uid || reviewerId === uid;
      if (!canDelete) {
        throw Object.assign(new Error('You cannot delete this comment.'), { status: 403 });
      }
      result.commentCount = Math.max(0, result.commentCount - 1);
      transaction.delete(commentRef);
      transaction.update(ref, { commentCount: result.commentCount });
      return result;
    });
  }

  return { getSocial, setLike, listComments, addComment, deleteComment };
}
