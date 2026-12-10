import { json, Router } from 'express';
import placesRouter from '../modules/places/places.routes.js';
import busynessRouter from '../modules/busyness/busyness.routes.js';
import { auth, db, getPhotoBucket } from '../config/firebase.js';
import { createRequireAuth } from '../middleware/auth.js';
import usersRouter from '../modules/users/users.routes.js';
import reviewsRouter from '../modules/reviews/reviews.routes.js';
import bookmarksRouter from '../modules/bookmarks/bookmarks.routes.js';
import friendsRouter from '../modules/friends/friends.routes.js';
import { createPhotosRouter } from '../modules/photos/photos.routes.js';
import { createPhotosService } from '../modules/photos/photos.service.js';
import { createUsersService } from '../modules/users/users.service.js';
import opsRouter from '../modules/ops/ops.routes.js';
import configRouter from '../modules/config/config.routes.js';

const router = Router();

// The ops dashboard does not use a Firebase session, so its routes mount before auth.
router.use('/ops', opsRouter);

// All app requests use the same Firebase session; there are no per-feature logins.
router.use(createRequireAuth((token) => auth.verifyIdToken(token, true)));

router.use(createPhotosRouter(createPhotosService(db, createUsersService(db), getPhotoBucket)));
router.use(json());
router.use('/config', configRouter);
router.use('/places', placesRouter);
router.use('/places', busynessRouter);
router.use(reviewsRouter);
router.use(bookmarksRouter);
router.use('/users', usersRouter);
router.use('/users', friendsRouter);

export default router;
