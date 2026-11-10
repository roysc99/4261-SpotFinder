import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import type { Place } from '@/data/places';
import { fetchBusyness, onBusynessReportSubmitted, type BusynessSummary } from '@/lib/busynessApi';

export type BusynessState =
  | { status: 'ready'; data: BusynessSummary }
  | { status: 'error' };

export function usePlaceBusyness(places: Pick<Place, 'id'>[]) {
  const [states, setStates] = useState<Record<string, BusynessState>>({});
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => onBusynessReportSubmitted(refresh), [refresh]);
  // Coordinate updates or new array references should not restart requests.
  const idsKey = JSON.stringify([...new Set(places.map((place) => place.id))].sort());

  useFocusEffect(useCallback(() => {
    const ids: string[] = JSON.parse(idsKey);
    let cancelled = false;
    let inFlight = false;
    const controllers = new Set<AbortController>();

    const load = async () => {
      if (inFlight) return;
      inFlight = true;
      setStates({});
      setLoading(ids.length > 0);
      await Promise.all(ids.map(async (id) => {
        const controller = new AbortController();
        controllers.add(controller);
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
          const data = await fetchBusyness(id, controller.signal);
          if (!cancelled) {
            setStates((current) => ({ ...current, [id]: { status: 'ready', data } }));
          }
        } catch {
          if (!cancelled) {
            setStates((current) => ({ ...current, [id]: { status: 'error' } }));
          }
        } finally {
          clearTimeout(timeout);
          controllers.delete(controller);
        }
      }));
      inFlight = false;
      if (!cancelled) setLoading(false);
    };

    void load();
    const timer = ids.length > 0 ? setInterval(() => void load(), 60000) : undefined;
    return () => {
      cancelled = true;
      clearInterval(timer);
      controllers.forEach((controller) => controller.abort());
    };
  }, [idsKey, revision]));

  return { states, loading, refresh };
}
