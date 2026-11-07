import type { Place } from '@/data/places';
import { apiRequest } from './api';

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
  const query = Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  return apiRequest<any[]>(`/places/${path}?${query}`);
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
