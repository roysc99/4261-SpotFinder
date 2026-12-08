import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { accountError } from '@/lib/errors';

export function useAccountList<T>(load: () => Promise<T[]>) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const result = await load();
      if (id === requestId.current) setItems(result);
    } catch (err) {
      if (id === requestId.current) setError(accountError(err));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [load]);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { requestId.current++; };
  }, [refresh]));

  return { items, setItems, loading, error, refresh };
}
