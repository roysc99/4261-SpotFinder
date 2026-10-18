import { Router } from 'express';
import placesRouter from '../modules/places/places.routes.js';
import busynessRouter from '../modules/busyness/busyness.routes.js';

const router = Router();

router.use('/places', placesRouter);
router.use('/places', busynessRouter);

export default router;
