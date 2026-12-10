import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../lib/api';
import { NotificationRecord } from '../types';

interface NotificationCacheState {
  userId: string | null;
  items: NotificationRecord[] | null;
  fetchedAt: number;
  inFlight: Promise<NotificationRecord[]> | null;
}

const CACHE_TTL_MS = 10_000;

const cache: NotificationCacheState = {
  userId: null,
  items: null,
  fetchedAt: 0,
  inFlight: null,
};

const listeners = new Set<(items: NotificationRecord[]) => void>();

function notifyListeners(items: NotificationRecord[]): void {
  for (const listener of listeners) {
    listener(items);
  }
}

export function primeNotificationsCache(userId: string, items: NotificationRecord[]): void {
  cache.userId = userId;
  cache.items = items;
  cache.fetchedAt = Date.now();
  notifyListeners(items);
}

export function resetNotificationsCache(): void {
  cache.userId = null;
  cache.items = null;
  cache.fetchedAt = 0;
  cache.inFlight = null;
}

async function fetchNotificationsDeduped(userId: string, force = false): Promise<NotificationRecord[]> {
  const isFresh =
    !force &&
    cache.userId === userId &&
    cache.items !== null &&
    Date.now() - cache.fetchedAt < CACHE_TTL_MS;

  if (isFresh && cache.items) {
    return cache.items;
  }

  if (cache.userId === userId && cache.inFlight) {
    return cache.inFlight;
  }

  cache.userId = userId;
  cache.inFlight = apiRequest<{ notifications: NotificationRecord[] }>('/api/notifications?limit=20')
    .then((res) => {
      const list = res.notifications || [];
      cache.items = list;
      cache.fetchedAt = Date.now();
      notifyListeners(list);
      return list;
    })
    .finally(() => {
      cache.inFlight = null;
    });

  return cache.inFlight;
}

export function useNotifications(userId: string | undefined) {
  const [notifications, setNotifications] = useState<NotificationRecord[]>(() =>
    userId && cache.userId === userId && cache.items ? cache.items : []
  );
  const [loading, setLoading] = useState<boolean>(Boolean(userId && !cache.items));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const listener = (items: NotificationRecord[]) => setNotifications(items);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const refresh = useCallback(
    async (force = false) => {
      if (!userId) {
        setNotifications([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const list = await fetchNotificationsDeduped(userId, force);
        setNotifications(list);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load notifications');
      } finally {
        setLoading(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  const markRead = useCallback(async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    const next = (cache.items || []).map((n) => (n.id === id ? { ...n, is_read: true } : n));
    cache.items = next;
    notifyListeners(next);
  }, []);

  const markAllRead = useCallback(async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    const next = (cache.items || []).map((n) => ({ ...n, is_read: true }));
    cache.items = next;
    notifyListeners(next);
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  return {
    notifications,
    unreadCount,
    loading,
    error,
    refresh,
    markRead,
    markAllRead,
  };
}
