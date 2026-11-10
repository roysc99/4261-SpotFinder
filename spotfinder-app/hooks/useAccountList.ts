import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { accountError } from '@/contexts/AuthContext';

export function useAccountList<T>(load: () => Promise<T[]>) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const version = ++request.current;
    setLoading(true); setError(null);
    try {
      const result = await load();
      if (version === request.current) setItems(result);
    } catch (err) {
      if (version === request.current) setError(accountError(err));
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, [load]);
  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { request.current++; };
  }, [refresh]));
  return { items, setItems, loading, error, refresh };
}
