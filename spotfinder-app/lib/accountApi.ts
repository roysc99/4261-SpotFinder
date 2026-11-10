import { apiRequest } from './api';

export type Profile = {
  uid: string;
  displayName: string;
  username: string | null;
  email: string;
  bio: string;
  createdAt: string | null;
  stats: { reviews: number; bookmarks: number; reports: number };
};
export type ReviewRatings = {
  seating: number;
  outlets: number;
  wifi: number;
  quietness: number;
};
export type ReviewVisibility = 'public' | 'friends';
export type ReviewInput = {
  placeName: string;
  ratings: ReviewRatings;
  notes?: string;
  visibility: ReviewVisibility;
};
export type Review = {
  id: string;
  userId: string;
  placeId: string;
  placeName: string;
  authorName: string;
  ratings?: ReviewRatings;
  notes?: string;
  visibility?: ReviewVisibility;
  isFriend?: boolean;
  // Older saved reviews used a single overall rating and required text.
  rating?: number;
  text?: string;
  createdAt: string | null;
};
export type Bookmark = {
  id: string;
  placeId: string;
  placeName: string;
  category: string;
  address: string;
};
export type Friend = { userId: string; displayName: string; username: string | null };
export type Friendships = { friends: Friend[]; incoming: Friend[]; outgoing: Friend[] };

export const fetchProfile = () => apiRequest<Profile>('/users/me');
export const saveProfile = (displayName: string, bio: string, username: string) =>
  apiRequest<Profile>('/users/me', { method: 'PATCH', body: JSON.stringify({ displayName, username, bio }) });
export const fetchMyReviews = () => apiRequest<Review[]>('/users/me/reviews');
export const fetchBookmarks = () => apiRequest<Bookmark[]>('/users/me/bookmarks');
export const fetchPlaceActivity = (placeId: string) =>
  apiRequest<{ bookmark: Bookmark | null; review: Review | null }>(`/users/me/places/${encodeURIComponent(placeId)}`);
export const fetchPlaceReviews = (placeId: string, audience: ReviewVisibility = 'public') =>
  apiRequest<Review[]>(`/places/${encodeURIComponent(placeId)}/reviews?audience=${audience}`);
export const saveReview = (placeId: string, review: ReviewInput) =>
  apiRequest<Review>(`/places/${encodeURIComponent(placeId)}/reviews`, {
    method: 'PUT', body: JSON.stringify(review),
  });
export const saveBookmark = (bookmark: Omit<Bookmark, 'id'>) =>
  apiRequest<Bookmark>(`/users/me/bookmarks/${encodeURIComponent(bookmark.placeId)}`, {
    method: 'PUT', body: JSON.stringify(bookmark),
  });
export const removeBookmark = (placeId: string) =>
  apiRequest<void>(`/users/me/bookmarks/${encodeURIComponent(placeId)}`, { method: 'DELETE' });

export const fetchFriendships = () => apiRequest<Friendships>('/users/me/friends');
export const searchFriendsByUsername = (username: string) =>
  apiRequest<Friend[]>(`/users/me/friends/search?username=${encodeURIComponent(username.trim())}`);
export const sendFriendRequest = (username: string) =>
  apiRequest<null>('/users/me/friend-requests', { method: 'POST', body: JSON.stringify({ username: username.trim() }) });
export const acceptFriendRequest = (userId: string) =>
  apiRequest<null>(`/users/me/friend-requests/${encodeURIComponent(userId)}/accept`, { method: 'POST' });
export const removeFriendConnection = (userId: string) =>
  apiRequest<null>(`/users/me/friends/${encodeURIComponent(userId)}`, { method: 'DELETE' });
