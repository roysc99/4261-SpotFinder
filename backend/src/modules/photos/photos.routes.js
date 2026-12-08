import { json, Router } from 'express';
import { createPhotosController } from './photos.controller.js';

export function createPhotosRouter(photos) {
  const router = Router();
  const controller = createPhotosController(photos);
  router.get('/places/:placeId/photos', controller.list);
  router.get('/users/me/photos', controller.listMine);
  // Only photo uploads accept a larger JSON body (a JPEG encoded as base64).
  router.post('/places/:placeId/photos', json({ limit: '7mb' }), controller.upload);
  router.delete('/places/:placeId/photos/:photoId', controller.remove);
  return router;
}
