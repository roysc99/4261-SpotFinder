import { Router } from 'express';
import { getMyBookmarks, saveMyBookmark, deleteMyBookmark } from './bookmarks.controller.js';

const router = Router();

router.get('/users/me/bookmarks', getMyBookmarks);
router.put('/users/me/bookmarks/:placeId', saveMyBookmark);
router.delete('/users/me/bookmarks/:placeId', deleteMyBookmark);

export default router;
