import { apiRequest } from '@/lib/api';
import type { ReviewRatings, ReviewVisibility, ReviewSocial } from '@/features/reviews/api';
import { normalizePlace, type Place } from '@/features/places/api';

export type Friend = { userId: string; displayName: string; username: string | null };
export type Friendships = { friends: Friend[]; incoming: Friend[]; outgoing: Friend[] };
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

export type FriendRatedPlace = Place & { friends: Friend[]; locationUnavailable: boolean };

export async function fetchFriendRatedPlaces(): Promise<FriendRatedPlace[]> {
  const rows = await apiRequest<any[]>('/users/me/friends/places');
  return rows.map((row) => ({ ...normalizePlace(row), friends: row.friends, locationUnavailable: row.locationUnavailable }));
}
