import { Router } from 'express';
import { getMyReviews, getPlaceReviews, savePlaceReview, deleteMyPlaceReview, getReviewSocial, likeReview, unlikeReview, getReviewComments, addReviewComment, deleteReviewComment } from './reviews.controller.js';

const router = Router();

router.get('/users/me/reviews', getMyReviews);
router.get('/places/:placeId/reviews', getPlaceReviews);
router.put('/places/:placeId/reviews', savePlaceReview);
router.delete('/places/:placeId/reviews', deleteMyPlaceReview);
router.get('/places/:placeId/reviews/:reviewerId/social', getReviewSocial);
router.put('/places/:placeId/reviews/:reviewerId/likes/me', likeReview);
router.delete('/places/:placeId/reviews/:reviewerId/likes/me', unlikeReview);
router.get('/places/:placeId/reviews/:reviewerId/comments', getReviewComments);
router.post('/places/:placeId/reviews/:reviewerId/comments', addReviewComment);
router.delete('/places/:placeId/reviews/:reviewerId/comments/:commentId', deleteReviewComment);

export default router;
