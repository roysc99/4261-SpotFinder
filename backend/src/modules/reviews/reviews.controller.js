import { db } from '../../config/firebase.js';
import { createUsersService } from '../users/users.service.js';
import { createReviewsService } from './reviews.service.js';

const users = createUsersService(db);
const reviews = createReviewsService(db, users);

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
