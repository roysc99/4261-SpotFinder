import { apiRequest } from '@/lib/api';
import type { ReviewRatings, Review } from '@/features/reviews/api';
import type { Bookmark } from '@/features/bookmarks/api';

export type Visibility = 'public' | 'friends';

export type Place = {
  id: string; // Google place ID
  name: string;
  category: string;
  formattedAddress: string;
  googleMapsUrl: string;
  visibility?: Visibility;
  latitude?: number;
  longitude?: number;
};

export type LocatedPlace = Place & { latitude: number; longitude: number };

export type CafeRatingCategory = 'overall' | keyof ReviewRatings;
export type RatedCafe = Place & {
  ratingSummary: Record<CafeRatingCategory, number | null> & { reviewCount: number };
};

export function normalizePlace(raw: any): Place {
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

export async function fetchTopRatedCafes(latitude: number, longitude: number): Promise<RatedCafe[]> {
  const rows = await get('top-rated-nearby', { latitude: String(latitude), longitude: String(longitude) });
  return rows.map((row) => ({ ...normalizePlace(row), ratingSummary: row.ratingSummary }));
}

export async function searchPlacesByName(name: string) {
  const rows = await get('searchByName', { name });
  return rows.map(normalizePlace);
}

export const fetchPlaceActivity = (placeId: string) =>
  apiRequest<{ bookmark: Bookmark | null; review: Review | null }>(`/users/me/places/${encodeURIComponent(placeId)}`);
