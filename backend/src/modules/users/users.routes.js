import { Router } from 'express';
import { getMyProfile, updateMyProfile, getMyPlaceActivity } from './users.controller.js';

const router = Router();

router.get('/me', getMyProfile);
router.patch('/me', updateMyProfile);
router.get('/me/places/:placeId', getMyPlaceActivity);

export default router;
