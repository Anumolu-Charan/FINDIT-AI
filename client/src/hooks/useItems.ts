import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { ItemRecord } from '../types';
import { useDebounce } from './useDebounce';

interface UsePublicItemsOptions {
  typeFilter: 'all' | 'lost' | 'found';
  categoryFilter: string;
  search: string;
  limit?: number;
}

export function usePublicItems({
  typeFilter,
  categoryFilter,
  search,
  limit = 24,
}: UsePublicItemsOptions) {
  const debouncedSearch = useDebounce(search, 300);
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (categoryFilter !== 'All') params.set('category', categoryFilter);
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      params.set('limit', String(limit));

      const res = await apiRequest<{ items: ItemRecord[] }>(`/api/items?${params.toString()}`);
      setItems(res.items || []);
    } catch (err) {
      setItems([]);
      setError(err instanceof Error ? err.message : 'Failed to load items');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, categoryFilter, debouncedSearch, limit]);

  useEffect(() => {
    void fetchItems();
  }, [fetchItems]);

  return { items, loading, error, refresh: fetchItems };
}

export function useMyItems() {
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ items: ItemRecord[] }>('/api/items/my');
      setItems(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load your reports');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { items, setItems, loading, error, refresh };
}
