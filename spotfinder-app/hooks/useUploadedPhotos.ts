import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { deletePlacePhoto, fetchUploadedPhotos, type UploadedPhoto } from '@/lib/photosApi';

export function useUploadedPhotos() {
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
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
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    try {
      const page = await fetchUploadedPhotos();
      if (mounted.current && version === request.current) {
        setPhotos(page.photos);
        setNextCursor(page.nextCursor);
      }
    } catch (err) {
      if (mounted.current && version === request.current) {
        setError(err instanceof Error ? err.message : 'Could not load uploads. Please try again.');
      }
    } finally {
      if (mounted.current && version === request.current) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { request.current++; };
  }, [refresh]));

  const loadMore = useCallback(async () => {
    if (!nextCursor || loading || moreBusy.current) return;
    const version = request.current;
    moreBusy.current = true;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await fetchUploadedPhotos(nextCursor);
      if (mounted.current && version === request.current) {
        setPhotos((current) => [...current, ...page.photos.filter((photo) => !current.some(({ id }) => id === photo.id))]);
        setNextCursor(page.nextCursor);
      }
    } catch (err) {
      if (mounted.current && version === request.current) {
        setError(err instanceof Error ? err.message : 'Could not load more uploads. Please try again.');
      }
    } finally {
      if (mounted.current && version === request.current) {
        moreBusy.current = false;
        setLoadingMore(false);
      }
    }
  }, [nextCursor, loading]);

  const remove = useCallback(async (photo: UploadedPhoto) => {
    await deletePlacePhoto(photo.placeId, photo.id);
    if (mounted.current) {
      setPhotos((current) => current.filter(({ id }) => id !== photo.id));
      void refresh();
    }
  }, [refresh]);

  return { photos, loading, loadingMore, error, hasMore: !!nextCursor, refresh, loadMore, remove };
}
