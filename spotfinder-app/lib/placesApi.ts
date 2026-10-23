import type { Place } from '@/data/places';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

function normalizePlace(raw: any): Place {
  const lat = raw.latitude ?? raw.location?.latitude;
  const lng = raw.longitude ?? raw.location?.longitude;
  return {
    id: raw.id,
    name: raw.name,
    category: raw.category ?? 'place',
    formattedAddress: raw.formattedAddress ?? '',
    googleMapsUrl: raw.googleMapsUrl ?? '',
    visibility: raw.visibility,
    latitude: typeof lat === 'number' ? lat : undefined,
    longitude: typeof lng === 'number' ? lng : undefined,
  };
}

async function get(path: string, params: Record<string, string>): Promise<any[]> {
  if (!API_URL) {
    throw new Error('Missing EXPO_PUBLIC_API_URL in your .env file.');
  }
  const query = Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const res = await fetch(`${API_URL}/api/places/${path}?${query}`);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body?.error?.message ?? message;
    } catch {
    }
    throw new Error(message);
  }
  const json = await res.json();
  return json.data ?? [];
}

export async function fetchNearbyPlaces(latitude: number, longitude: number) {
  const rows = await get('nearby', {
    latitude: String(latitude),
    longitude: String(longitude),
  });
  return rows.map(normalizePlace);
}

export async function searchPlacesByName(name: string) {
  const rows = await get('searchByName', { name });
  return rows.map(normalizePlace);
}
