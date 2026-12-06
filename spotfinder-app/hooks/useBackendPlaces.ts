import { useEffect, useRef, useState } from 'react';

import type { Place } from '@/data/places';
import { distanceMeters, type Coords } from '@/lib/geo';
import { fetchNearbyPlaces, searchPlacesByName } from '@/lib/placesApi';

const REFETCH_DISTANCE_METERS = 300; 
const SEARCH_DEBOUNCE_MS = 400;

export function useBackendPlaces(position: Coords | null, query: string) {
  const [nearby, setNearby] = useState<Place[]>([]);
  const [results, setResults] = useState<Place[] | null>(null);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [nearbyLoaded, setNearbyLoaded] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastFetchPosition = useRef<Coords | null>(null);
  const nearbyRequest = useRef(0);
  const searchRequest = useRef(0);

  const trimmed = query.trim().slice(0, 100); 

  useEffect(() => {
    if (!position) return;
    const last = lastFetchPosition.current;
    if (last && distanceMeters(last, position) < REFETCH_DISTANCE_METERS) return;
    lastFetchPosition.current = position;

    const id = ++nearbyRequest.current;
    setLoadingNearby(true);
    fetchNearbyPlaces(position.latitude, position.longitude)
      .then((places) => {
        if (id !== nearbyRequest.current) return;
        setNearby(places);
        setNearbyLoaded(true);
        setError(null);
      })
      .catch((e: Error) => {
        if (id !== nearbyRequest.current) return;
        lastFetchPosition.current = null; 
        setError(e.message);
      })
      .finally(() => {
        if (id === nearbyRequest.current) setLoadingNearby(false);
      });
  }, [position]);

  useEffect(() => {
    const id = ++searchRequest.current;
    if (trimmed === '') {
      setResults(null);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const places = await searchPlacesByName(trimmed);
        if (id !== searchRequest.current) return;
        setResults(places);
        setError(null);
      } catch (e) {
        if (id !== searchRequest.current) return;
        setResults([]);
        setError((e as Error).message);
      } finally {
        if (id === searchRequest.current) setSearching(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [trimmed]);

  return { nearby, nearbyLoaded, results, loading: loadingNearby || searching, error };
}
