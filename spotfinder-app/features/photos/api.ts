import { apiRequest } from '@/lib/api';

export type PlacePhoto = {
  id: string;
  placeId: string;
  placeName?: string;
  userId: string;
  authorName: string;
  imageUrl: string;
  width: number;
  height: number;
  createdAt: string | null;
  canDelete: boolean;
};

export type PhotoInput = { imageBase64: string; width: number; height: number; placeName?: string };
export type PhotoPage = { photos: PlacePhoto[]; nextCursor: string | null };
export type UploadedPhoto = PlacePhoto & { placeName: string };
export type UploadedPhotoPage = { photos: UploadedPhoto[]; nextCursor: string | null };

const path = (placeId: string) => `/places/${encodeURIComponent(placeId)}/photos`;

async function photoRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.method === 'POST' ? 90_000 : 30_000);
  try {
    return await apiRequest<T>(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('The request took too long. Please try again.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export const fetchPlacePhotos = (placeId: string, after?: string) =>
  photoRequest<PhotoPage>(`${path(placeId)}${after ? `?after=${encodeURIComponent(after)}` : ''}`);

export const fetchUploadedPhotos = (after?: string) =>
  photoRequest<UploadedPhotoPage>(`/users/me/photos${after ? `?after=${encodeURIComponent(after)}` : ''}`);

export const uploadPlacePhoto = (placeId: string, photo: PhotoInput) =>
  photoRequest<PlacePhoto>(path(placeId), { method: 'POST', body: JSON.stringify(photo) });

export const deletePlacePhoto = (placeId: string, photoId: string) =>
  photoRequest<null>(`${path(placeId)}/${encodeURIComponent(photoId)}`, { method: 'DELETE' });
