import { useFocusEffect } from 'expo-router';
import { useCallback,useEffect,useState } from 'react';
import type { Place } from '@/features/places/api';
import {
  fetchBusyness,
  onBusynessReportSubmitted,
  type BusynessSummary,
} from '@/features/busyness/api';

export type BusynessState=
  |{ status: 'ready'; data: BusynessSummary }
  |{ status: 'error' };

export function usePlaceBusyness(places: Pick<Place,'id'>[]) {
  const [states,setStates]=useState<Record<string,BusynessState>>({});
  const [loading,setLoading]=useState(false);
  const [refreshCount,setRefreshCount]=useState(0);
  const refresh=useCallback(() => setRefreshCount((count) => count+1),[]);
  useEffect(() => onBusynessReportSubmitted(refresh),[refresh]);
  // Coordinate updates or new array references should not restart requests.
  const idsKey=JSON.stringify([...new Set(places.map((place) => place.id))].sort());

  useFocusEffect(useCallback(() => {
    const ids: string[]=JSON.parse(idsKey);
    let cancelled=false;
    let fetching=false;
    let activeRequest: AbortController;

    const load=async () => {
      if(fetching) return;
      fetching=true;
      setStates({});
      setLoading(ids.length>0);
      const controller=new AbortController();
      activeRequest=controller;
      const timeout=setTimeout(() => controller.abort(),15000);
      await Promise.all(ids.map(async (id) => {
        try {
          const data=await fetchBusyness(id,controller.signal);
          if(!cancelled) {
            setStates((current) => ({ ...current,[id]: { status: 'ready',data } }));
          }
        } catch {
          if(!cancelled) {
            setStates((current) => ({ ...current,[id]: { status: 'error' } }));
          }
        }
      }));
      clearTimeout(timeout);
      fetching=false;
      if(!cancelled) setLoading(false);
    };

    void load();
    const timer=ids.length>0? setInterval(() => void load(),60000):undefined;
    return () => {
      cancelled=true;
      clearInterval(timer);
      activeRequest.abort();
    };
  },[idsKey,refreshCount]));

  return { states,loading,refresh };
}
