import { apiRequest } from '@/lib/api';

export type Profile = {
  uid: string;
  displayName: string;
  username: string | null;
  email: string;
  createdAt: string | null;
  stats: { reviews: number; bookmarks: number; reports: number };
};

export const fetchProfile = () => apiRequest<Profile>('/users/me');
export const saveProfile = (displayName: string, username: string) =>
  apiRequest<Profile>('/users/me', { method: 'PATCH', body: JSON.stringify({ displayName, username }) });
