import { Router } from 'express';
import { getMyReviews, getPlaceReviews, savePlaceReview } from './reviews.controller.js';

const router = Router();

router.get('/users/me/reviews', getMyReviews);
router.get('/places/:placeId/reviews', getPlaceReviews);
router.put('/places/:placeId/reviews', savePlaceReview);

export default router;
