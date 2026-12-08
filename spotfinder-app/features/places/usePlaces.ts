import { useEffect,useRef,useState,useMemo } from 'react';
import {
  type Place,
  fetchNearbyPlaces,
  searchPlacesByName,
  type LocatedPlace,
} from '@/features/places/api';
import { distanceMeters,type Coords } from '@/lib/geo';

const REFETCH_DISTANCE_METERS=300;
const SEARCH_DEBOUNCE_MS=400;

export function useBackendPlaces(position: Coords|null,query: string) {
  const [nearby,setNearby]=useState<Place[]>([]);
  const [results,setResults]=useState<Place[]|null>(null);
  const [loadingNearby,setLoadingNearby]=useState(false);
  const [nearbyLoaded,setNearbyLoaded]=useState(false);
  const [searching,setSearching]=useState(false);
  const [error,setError]=useState<string|null>(null);

  const lastFetchPosition=useRef<Coords|null>(null);
  const nearbyRequest=useRef(0);

  const searchText=query.trim().slice(0,100);

  useEffect(() => {
    if(!position) return;
    const last=lastFetchPosition.current;
    if(last&&distanceMeters(last,position)<REFETCH_DISTANCE_METERS) return;
    lastFetchPosition.current=position;

    const id=++nearbyRequest.current;
    setLoadingNearby(true);
    fetchNearbyPlaces(position.latitude,position.longitude)
      .then((places) => {
        if(id!==nearbyRequest.current) return;
        setNearby(places);
        setNearbyLoaded(true);
        setError(null);
      })
      .catch((e: Error) => {
        if(id!==nearbyRequest.current) return;
        lastFetchPosition.current=null;
        setError(e.message);
      })
      .finally(() => {
        if(id===nearbyRequest.current) setLoadingNearby(false);
      });
  },[position]);

  useEffect(() => {
    let cancelled=false;
    if(searchText==='') {
      setResults(null);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer=setTimeout(async () => {
      try {
        const places=await searchPlacesByName(searchText);
        if(cancelled) return;
        setResults(places);
        setError(null);
      } catch(e) {
        if(cancelled) return;
        setResults([]);
        setError((e as Error).message);
      } finally {
        if(!cancelled) setSearching(false);
      }
    },SEARCH_DEBOUNCE_MS);

    return () => { cancelled=true; clearTimeout(timer); };
  },[searchText]);

  return { nearby,nearbyLoaded,results,loading: loadingNearby||searching,error };
}

/** Select places with valid coordinates supplied by the backend. */
export function usePlaceLocations(places: Place[]) {
  const located=useMemo(
    () => places.filter((place): place is LocatedPlace =>
      typeof place.latitude==='number'&&
      typeof place.longitude==='number'
    ),
    [places]
  );

  const missing=places.length-located.length;
  const error=missing>0
    ? `Coordinates are unavailable for ${missing} place(s).`
    :null;

  return { places: located,error };
}
