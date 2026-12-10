import { Bell, CheckCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { NotificationRecord } from '../types';

export function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = () => {
    setLoading(true);
    apiRequest<{ notifications: NotificationRecord[] }>('/api/notifications')
      .then((res) => setNotifications(res.notifications || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <AppShell title="Notifications" subtitle="Alerts from Matchmaker, Verification, and Recovery agents.">
      <div className="mb-5 flex justify-end">
        <button
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
        >
          <CheckCheck className="h-4 w-4 text-cyan-300" />
          Mark All as Read
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card h-20 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <Bell className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 text-sm font-semibold text-white">You’re all caught up</p>
          <p className="mt-1 text-xs text-slate-400">Notifications appear here as soon as AI agents detect leads.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`glass-card flex flex-col justify-between gap-3 rounded-2xl p-5 sm:flex-row sm:items-center ${
                !n.is_read ? 'border-cyan-500/40' : ''
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="h-2 w-2 rounded-full bg-cyan-400" />}
                  <h3 className="text-sm font-semibold text-white">{n.title}</h3>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{n.message}</p>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {n.related_match_id && (
                  <Link
                    to="/matches"
                    className="rounded-lg bg-violet-600/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    View Match
                  </Link>
                )}
                {!n.is_read && (
                  <button
                    onClick={() => markRead(n.id)}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
