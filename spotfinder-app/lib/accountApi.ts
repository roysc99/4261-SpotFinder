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
  social?: ReviewSocial;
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
export type ReviewSocial = { likeCount: number; commentCount: number; likedByMe: boolean };
export type ReviewComment = { id: string; userId: string; text: string; createdAt: string | null; author: Friend; canDelete: boolean };
export type ReviewCommentPage = { social: ReviewSocial; comments: ReviewComment[]; nextCursor: string | null };
export type FriendPick = {
  placeId: string;
  placeName: string;
  friends: Friend[];
  ratingSummary: Record<'overall' | keyof ReviewRatings, number | null> & { reviewCount: number };
};
export type FriendActivity = {
  id: string;
  placeId: string;
  placeName: string;
  author: Friend;
  ratings: Record<keyof ReviewRatings, number | null>;
  overall: number | null;
  visibility: ReviewVisibility;
  createdAt: string | null;
  updatedAt: string | null;
  social: ReviewSocial;
};
export type FriendsFeed = { friendCount: number; picks: FriendPick[]; activity: FriendActivity[] };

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
export const deleteReview = (placeId: string) =>
  apiRequest<null>(`/places/${encodeURIComponent(placeId)}/reviews`, { method: 'DELETE' });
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

export const fetchFriendsFeed = () => apiRequest<FriendsFeed>('/users/me/friends/feed');
const reviewInteractionPath = (placeId: string, reviewerId: string) =>
  `/places/${encodeURIComponent(placeId)}/reviews/${encodeURIComponent(reviewerId)}`;
export const fetchReviewSocial = (placeId: string, reviewerId: string) =>
  apiRequest<ReviewSocial>(`${reviewInteractionPath(placeId, reviewerId)}/social`);
export const setReviewLike = (placeId: string, reviewerId: string, liked: boolean) =>
  apiRequest<ReviewSocial>(`${reviewInteractionPath(placeId, reviewerId)}/likes/me`, { method: liked ? 'PUT' : 'DELETE' });
export const fetchReviewComments = (placeId: string, reviewerId: string, after?: string) =>
  apiRequest<ReviewCommentPage>(`${reviewInteractionPath(placeId, reviewerId)}/comments${after ? `?after=${encodeURIComponent(after)}` : ''}`);
export const addReviewComment = (placeId: string, reviewerId: string, text: string) =>
  apiRequest<{ social: ReviewSocial; comment: ReviewComment }>(`${reviewInteractionPath(placeId, reviewerId)}/comments`, { method: 'POST', body: JSON.stringify({ text }) });
export const deleteReviewComment = (placeId: string, reviewerId: string, commentId: string) =>
  apiRequest<ReviewSocial>(`${reviewInteractionPath(placeId, reviewerId)}/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' });
