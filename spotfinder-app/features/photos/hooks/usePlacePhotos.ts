import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deletePlacePhoto,
  fetchPlacePhotos,
  uploadPlacePhoto,
  type PhotoInput,
  type PlacePhoto,
} from '@/features/photos/api';

export function usePlacePhotos(placeId: string) {
  const [photos, setPhotos] = useState<PlacePhoto[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingStatus, setLoadingStatus] = useState<'refresh' | 'more' | null>('refresh');
  const loading = loadingStatus === 'refresh';
  const loadingMore = loadingStatus === 'more';
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);
  const moreBusy = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current++; };
  }, []);

  const refresh = useCallback(async () => {
    const version = ++request.current;
    moreBusy.current = false;
    setLoadingStatus('refresh');
    setError(null);
    try {
      const page = await fetchPlacePhotos(placeId);
      if (version !== request.current) return;
      setPhotos(page.photos);
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (version === request.current) {
        setError(err instanceof Error ? err.message : 'Could not load photos. Please try again.');
      }
    } finally {
      if (version === request.current) setLoadingStatus(null);
    }
  }, [placeId]);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { request.current++; };
  }, [refresh]));

  const loadMore = async () => {
    if (!nextCursor || loading || moreBusy.current) return;
    const version = request.current;
    moreBusy.current = true;
    setLoadingStatus('more');
    setError(null);
    try {
      const page = await fetchPlacePhotos(placeId, nextCursor);
      if (version !== request.current) return;
      setPhotos((current) => [...current, ...page.photos.filter((photo) => !current.some(({ id }) => id === photo.id))]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (version === request.current) {
        setError(err instanceof Error ? err.message : 'Could not load more photos. Please try again.');
      }
    } finally {
      if (version === request.current) {
        moreBusy.current = false;
        setLoadingStatus(null);
      }
    }
  };

  const upload = async (input: PhotoInput) => {
    const photo = await uploadPlacePhoto(placeId, input);
    if (mounted.current) {
      setPhotos((current) => [photo, ...current.filter(({ id }) => id !== photo.id)]);
      void refresh();
    }
  };

  const remove = async (photoId: string) => {
    await deletePlacePhoto(placeId, photoId);
    if (mounted.current) {
      setPhotos((current) => current.filter(({ id }) => id !== photoId));
      void refresh();
    }
  };

  return { photos, loading, loadingMore, error, hasMore: !!nextCursor, refresh, loadMore, upload, remove };
}
