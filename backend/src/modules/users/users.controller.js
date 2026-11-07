import { db } from '../../config/firebase.js';
import { createUsersService } from './users.service.js';
import { createReviewsService } from '../reviews/reviews.service.js';
import { createBookmarksService } from '../bookmarks/bookmarks.service.js';

const users = createUsersService(db);
const reviews = createReviewsService(db, users);
const bookmarks = createBookmarksService(db);

export async function getMyProfile(req, res) {
  const profile = await users.getProfile(req.user);
  res.json({ data: profile });
}

export async function updateMyProfile(req, res) {
  const profile = await users.updateProfile(req.user, req.body);
  res.json({ data: profile });
}

export async function getMyPlaceActivity(req, res) {
  const [bookmark, review] = await Promise.all([
    bookmarks.getUserBookmark(req.user.uid, req.params.placeId),
    reviews.getUserReview(req.user.uid, req.params.placeId),
  ]);
  res.json({ data: { bookmark, review } });
}
