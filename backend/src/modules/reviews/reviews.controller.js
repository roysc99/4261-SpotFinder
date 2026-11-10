import { db } from '../../config/firebase.js';
import { createUsersService } from '../users/users.service.js';
import { createReviewsService } from './reviews.service.js';
import { createReviewInteractionsService } from './reviews.interactions.service.js';

const users = createUsersService(db);
const reviews = createReviewsService(db, users);
const interactions = createReviewInteractionsService(db, users);

export async function getReviewSocial(req, res) {
  res.json({ data: await interactions.getSocial(req.user.uid, req.params.placeId, req.params.reviewerId) });
}

export async function likeReview(req, res) {
  res.json({ data: await interactions.setLike(req.user.uid, req.params.placeId, req.params.reviewerId, true) });
}

export async function unlikeReview(req, res) {
  res.json({ data: await interactions.setLike(req.user.uid, req.params.placeId, req.params.reviewerId, false) });
}

export async function getReviewComments(req, res) {
  res.json({ data: await interactions.listComments(req.user.uid, req.params.placeId, req.params.reviewerId, req.query.after) });
}

export async function addReviewComment(req, res) {
  res.status(201).json({ data: await interactions.addComment(req.user, req.params.placeId, req.params.reviewerId, req.body) });
}

export async function deleteReviewComment(req, res) {
  res.json({ data: await interactions.deleteComment(req.user.uid, req.params.placeId, req.params.reviewerId, req.params.commentId) });
}

export async function getMyReviews(req, res) {
  const result = await reviews.listUserReviews(req.user.uid);
  res.json({ data: result });
}

export async function getPlaceReviews(req, res) {
  const result = await reviews.listPlaceReviews(req.params.placeId, req.user.uid, req.query.audience);
  res.json({ data: result });
}

export async function savePlaceReview(req, res) {
  const review = await reviews.saveReview(req.user, req.params.placeId, req.body);
  res.json({ data: review });
}

export async function deleteMyPlaceReview(req, res) {
  await reviews.deleteReview(req.user.uid, req.params.placeId);
  res.json({ data: null });
}
