import { apiRequest } from '@/lib/api';

export type Bookmark = {
  id: string;
  placeId: string;
  placeName: string;
  category: string;
  address: string;
};
export const fetchBookmarks = () => apiRequest<Bookmark[]>('/users/me/bookmarks');
export const saveBookmark = (bookmark: Omit<Bookmark, 'id'>) =>
  apiRequest<Bookmark>(`/users/me/bookmarks/${encodeURIComponent(bookmark.placeId)}`, {
    method: 'PUT', body: JSON.stringify(bookmark),
  });
export const removeBookmark = (placeId: string) =>
  apiRequest<void>(`/users/me/bookmarks/${encodeURIComponent(placeId)}`, { method: 'DELETE' });
