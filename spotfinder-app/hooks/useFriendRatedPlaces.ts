import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { accountError } from '@/contexts/AuthContext';
import { fetchFriendRatedPlaces, type FriendRatedPlace } from '@/lib/placesApi';

export function useFriendRatedPlaces(enabled: boolean) {
  const [places, setPlaces] = useState<FriendRatedPlace[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    const version = ++request.current;
    setLoading(true); setError(null);
    try {
      const result = await fetchFriendRatedPlaces();
      if (version === request.current) { setPlaces(result); setLoaded(true); }
    } catch (err) { if (version === request.current) setError(accountError(err)); }
    finally { if (version === request.current) setLoading(false); }
  }, [enabled]);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { request.current++; };
  }, [refresh]));

  return { places, loading: enabled && (loading || (!loaded && !error)), error, refresh };
}
