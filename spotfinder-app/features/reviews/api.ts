import { apiRequest } from '@/lib/api';
import type { Friend } from '@/features/friends/api';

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
export type ReviewSocial = { likeCount: number; commentCount: number; likedByMe: boolean };
export type ReviewComment = { id: string; userId: string; text: string; createdAt: string | null; author: Friend; canDelete: boolean };
export type ReviewCommentPage = { social: ReviewSocial; comments: ReviewComment[]; nextCursor: string | null };
export const fetchMyReviews = () => apiRequest<Review[]>('/users/me/reviews');
export const fetchPlaceReviews = (placeId: string, audience: ReviewVisibility = 'public') =>
  apiRequest<Review[]>(`/places/${encodeURIComponent(placeId)}/reviews?audience=${audience}`);
export const saveReview = (placeId: string, review: ReviewInput) =>
  apiRequest<Review>(`/places/${encodeURIComponent(placeId)}/reviews`, {
    method: 'PUT', body: JSON.stringify(review),
  });
export const deleteReview = (placeId: string) =>
  apiRequest<null>(`/places/${encodeURIComponent(placeId)}/reviews`, { method: 'DELETE' });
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

export const REVIEW_CATEGORIES = [
  { key: 'seating', label: 'Seating', hint: 'How easy was it to find a seat?', low: 'Hard to find', high: 'Plenty of seats' },
  { key: 'outlets', label: 'Outlet availability', hint: 'Could you find somewhere to charge?', low: 'Very few outlets', high: 'Easy to plug in' },
  { key: 'wifi', label: 'Wi-Fi', hint: 'How well did the connection work?', low: 'Unreliable', high: 'Fast and reliable' },
  { key: 'quietness', label: 'Quietness', hint: 'How quiet was the space?', low: 'Very noisy', high: 'Very quiet' },
] as const;
