import { db } from '../../config/firebase.js';
import { createBookmarksService } from './bookmarks.service.js';

const bookmarks = createBookmarksService(db);

export async function getMyBookmarks(req, res) {
  const result = await bookmarks.listUserBookmarks(req.user.uid);
  res.json({ data: result });
}

export async function saveMyBookmark(req, res) {
  const bookmark = await bookmarks.saveBookmark(req.user, req.params.placeId, req.body);
  res.json({ data: bookmark });
}

export async function deleteMyBookmark(req, res) {
  await bookmarks.deleteBookmark(req.user, req.params.placeId);
  res.status(204).end();
}
