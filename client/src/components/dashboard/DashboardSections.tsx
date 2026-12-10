import { Activity, ArrowRight, Bell, Bot, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AgentLogRecord, ItemRecord, NotificationRecord } from '../../types';
import { StatusBadge, TypeBadge } from '../StatusBadge';

export function RecentActivityPanel({
  items,
  loading,
}: {
  items: ItemRecord[];
  loading: boolean;
}) {
  return (
    <div className="glass-card rounded-2xl p-6 lg:col-span-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-cyan-300" />
          <h2 className="text-base font-semibold text-white">Recent Activity</h2>
        </div>
        <Link to="/my-reports" className="text-xs font-semibold text-violet-300 hover:text-violet-200">
          View All
        </Link>
      </div>

      {loading ? (
        <div className="mt-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-white/5" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-white/10 p-8 text-center">
          <p className="text-sm text-slate-300">You haven’t reported any lost or found items yet.</p>
          <div className="mt-4 flex justify-center gap-3">
            <Link to="/report/lost" className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white">
              Report Lost Item
            </Link>
            <Link to="/report/found" className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-white">
              Report Found Item
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-white/5">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.item_name}
                    className="h-11 w-11 rounded-lg object-cover border border-white/10"
                  />
                ) : (
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/5 text-slate-500">
                    <Package className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-white">{item.item_name}</p>
                    <span className="font-mono text-[11px] text-slate-400">{item.tracking_code}</span>
                  </div>
                  <p className="truncate text-xs text-slate-400">
                    {item.location} • {item.event_date}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <TypeBadge type={item.type} />
                <StatusBadge status={item.status} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DashboardNotificationsPanel({
  notifications,
}: {
  notifications: NotificationRecord[];
}) {
  return (
    <div className="glass-card rounded-2xl p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-violet-300" />
          <h2 className="text-base font-semibold text-white">Notifications</h2>
        </div>
        <Link to="/notifications" className="text-xs font-semibold text-violet-300 hover:text-violet-200">
          See all
        </Link>
      </div>

      <div className="mt-4 space-y-3">
        {notifications.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            No notifications yet. You will be alerted automatically when AI finds a match.
          </p>
        ) : (
          notifications.slice(0, 5).map((note) => (
            <Link
              key={note.id}
              to={note.related_match_id ? '/matches' : '/notifications'}
              className={`block rounded-xl border p-3 transition hover:border-violet-500/40 ${
                note.is_read ? 'border-white/5 bg-white/[0.02]' : 'border-cyan-500/30 bg-cyan-500/5'
              }`}
            >
              <p className="text-xs font-semibold text-white">{note.title}</p>
              <p className="mt-1 line-clamp-2 text-xs text-slate-400">{note.message}</p>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}

export function AgentExecutionsPanel({ logs }: { logs: AgentLogRecord[] }) {
  return (
    <div className="glass-card mt-6 rounded-2xl p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-emerald-300" />
          <h2 className="text-base font-semibold text-white">Recent AI Agent Executions</h2>
        </div>
        <Link
          to="/matches"
          className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
        >
          Go to AI Matches <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {logs.length === 0 ? (
        <p className="mt-4 text-xs text-slate-400">
          Submit a lost or found item to watch ItemDetective, Matchmaker, and RecoveryCoordinator run in real time.
        </p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {logs.slice(0, 6).map((log) => (
            <div key={log.id} className="rounded-xl border border-white/10 bg-[#050816]/60 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-violet-300">{log.agent_name}</span>
                <span className="font-mono text-[11px] text-slate-400">
                  {log.duration_ms ? `${log.duration_ms}ms` : ''}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-300">{log.summary}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
