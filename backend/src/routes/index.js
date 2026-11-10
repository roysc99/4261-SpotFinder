import { Router } from 'express';
import placesRouter from '../modules/places/places.routes.js';
import busynessRouter from '../modules/busyness/busyness.routes.js';
import { auth } from '../config/firebase.js';
import { createRequireAuth } from '../middleware/auth.js';
import usersRouter from '../modules/users/users.routes.js';
import reviewsRouter from '../modules/reviews/reviews.routes.js';
import bookmarksRouter from '../modules/bookmarks/bookmarks.routes.js';
import friendsRouter from '../modules/friends/friends.routes.js';

const router = Router();

// All app requests use the same Firebase session; there are no per-feature logins.
router.use(createRequireAuth((token) => auth.verifyIdToken(token, true)));

router.use('/places', placesRouter);
router.use('/places', busynessRouter);
router.use(reviewsRouter);
router.use(bookmarksRouter);
router.use('/users', usersRouter);
router.use('/users', friendsRouter);

export default router;
