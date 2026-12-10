import { useAccountList } from '@/hooks/useAccountList';
import { deletePlacePhoto, fetchUploadedPhotos, type UploadedPhoto } from '@/features/photos/api';

export function useUploadedPhotos() {
  const { items: photos, loading, error, refresh } = useAccountList(fetchUploadedPhotos);

  const remove = async (photo: UploadedPhoto) => {
    await deletePlacePhoto(photo.placeId, photo.id);
    await refresh();
  };

  return { photos, loading, error, refresh, remove };
}
