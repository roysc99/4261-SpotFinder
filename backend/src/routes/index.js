import { Router } from 'express';
import placesRouter from '../modules/places/places.routes.js';

const router = Router();

router.use('/places', placesRouter);

export default router;
