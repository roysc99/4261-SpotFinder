import { getFirebaseAuth } from './firebaseAuth';

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (!baseUrl) throw new Error('Missing EXPO_PUBLIC_API_URL in your .env file.');
  const auth = getFirebaseAuth();
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to continue.');

  const send = async (forceRefresh: boolean) => {
    const token = await user.getIdToken(forceRefresh);
    return fetch(`${baseUrl}/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers, Authorization: `Bearer ${token}` },
    });
  };
  let response = await send(false);
  // A renewed token uses the same session without asking the user to sign in again.
  if (response.status === 401) response = await send(true);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error?.message || `Request failed (${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  const body = await response.json();
  return body.data as T;
}
