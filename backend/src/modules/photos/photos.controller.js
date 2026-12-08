export function createPhotosController(photos) {
  return {
    async list(req, res) {
      res.json({ data: await photos.listPhotos(req.params.placeId, req.user.uid, req.query.after) });
    },
    async listMine(req, res) {
      res.json({ data: await photos.listUserPhotos(req.user, req.query.after) });
    },
    async upload(req, res) {
      res.status(201).json({ data: await photos.uploadPhoto(req.user, req.params.placeId, req.body) });
    },
    async remove(req, res) {
      await photos.deletePhoto(req.user.uid, req.params.placeId, req.params.photoId);
      res.json({ data: null });
    },
  };
}
