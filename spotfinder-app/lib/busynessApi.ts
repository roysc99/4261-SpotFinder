import type { Busyness } from '@/components/BusynessPrompt';

// Set EXPO_PUBLIC_API_URL in your .env file, e.g. http://192.168.1.50:3000
const API_URL = process.env.EXPO_PUBLIC_API_URL;

export type BusynessSummary = {
  placeId: string;
  level: 'quiet' | 'moderate' | 'busy' | 'unknown';
  reportCount: number;
  latestReportAt: string | null;
};

export async function fetchBusyness(placeId: string, signal?: AbortSignal): Promise<BusynessSummary> {
  if (!API_URL) {
    throw new Error('Missing EXPO_PUBLIC_API_URL in your .env file.');
  }

  const res = await fetch(
    `${API_URL}/api/places/${encodeURIComponent(placeId)}/getBusyness`,
    { signal }
  );
  if (!res.ok) {
    throw new Error(`Unable to load busyness (${res.status}).`);
  }
  const json = await res.json();
  return json.data;
}

export async function submitBusynessReport(placeId: string, level: Busyness) {
  if (!API_URL) {
    throw new Error('Missing EXPO_PUBLIC_API_URL in your .env file.');
  }

  const res = await fetch(
    `${API_URL}/api/places/${encodeURIComponent(placeId)}/submitBusynessReport`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // 'Authorization': `Bearer ${token}`, // add if your API requires auth
      },
      // Your backend expects lowercase: "quiet" | "moderate" | "busy"
      body: JSON.stringify({ level: level.toLowerCase() }),
    }
  );

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body?.error?.message ?? message;
    } catch {
      // response had no JSON body
    }
    throw new Error(message);
  }

  return res.json().catch(() => null);
}
