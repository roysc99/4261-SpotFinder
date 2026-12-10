import { useCallback } from 'react';
import { useAccountList } from '@/hooks/useAccountList';
import {
  deletePlacePhoto,
  fetchPlacePhotos,
  uploadPlacePhoto,
  type PhotoInput,
} from '@/features/photos/api';

export function usePlacePhotos(placeId: string) {
  const load = useCallback(() => fetchPlacePhotos(placeId), [placeId]);
  const { items: photos, loading, error, refresh } = useAccountList(load);

  const upload = async (input: PhotoInput) => {
    await uploadPlacePhoto(placeId, input);
    await refresh();
  };

  const remove = async (photoId: string) => {
    await deletePlacePhoto(placeId, photoId);
    await refresh();
  };

  return { photos, loading, error, refresh, upload, remove };
}
