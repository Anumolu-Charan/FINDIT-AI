import {
  Activity,
  ArrowRight,
  Bell,
  Bot,
  CheckCircle2,
  Package,
  SearchCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { StatusBadge, TypeBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { DashboardData } from '../types';

export function DashboardPage() {
  const { profile } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<DashboardData>('/api/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  const kpis = [
    {
      label: 'Lost Items Reported',
      value: data?.stats.total_lost ?? 0,
      icon: SearchCheck,
      color: 'text-rose-300 bg-rose-500/15 border-rose-500/25',
    },
    {
      label: 'Found Items Reported',
      value: data?.stats.total_found ?? 0,
      icon: Package,
      color: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/25',
    },
    {
      label: 'Potential AI Matches',
      value: data?.stats.potential_matches ?? 0,
      icon: Sparkles,
      color: 'text-violet-300 bg-violet-500/15 border-violet-500/25',
    },
    {
      label: 'Recovered Items',
      value: data?.stats.recovered_items ?? 0,
      icon: CheckCircle2,
      color: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/25',
    },
  ];

  return (
    <AppShell
      title={`Welcome back, ${profile?.full_name || 'Member'}`}
      subtitle="Real-time overview of your reports, AI matches, and agent activity."
    >
      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-400">{kpi.label}</p>
                <div className={`rounded-xl border p-2 ${kpi.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-white">
                {loading ? '—' : kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {/* Recent Activity */}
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
          ) : (data?.recent_items.length || 0) === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-white/10 p-8 text-center">
              <p className="text-sm text-slate-300">You haven’t reported any lost or found items yet.</p>
              <div className="mt-4 flex justify-center gap-3">
                <Link
                  to="/report/lost"
                  className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  Report Lost Item
                </Link>
                <Link
                  to="/report/found"
                  className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-white"
                >
                  Report Found Item
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-white/5">
              {data!.recent_items.map((item) => (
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

        {/* Notifications */}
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
            {(data?.notifications.length || 0) === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No notifications yet. You will be alerted automatically when AI finds a match.
              </p>
            ) : (
              data!.notifications.slice(0, 5).map((note) => (
                <Link
                  key={note.id}
                  to={note.related_match_id ? '/matches' : '/notifications'}
                  className={`block rounded-xl border p-3 transition hover:border-violet-500/40 ${
                    note.is_read
                      ? 'border-white/5 bg-white/[0.02]'
                      : 'border-cyan-500/30 bg-cyan-500/5'
                  }`}
                >
                  <p className="text-xs font-semibold text-white">{note.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-400">{note.message}</p>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Multi-Agent Execution Trace */}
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

        {(data?.agent_logs.length || 0) === 0 ? (
          <p className="mt-4 text-xs text-slate-400">
            Submit a lost or found item to watch ItemDetective, Matchmaker, and RecoveryCoordinator run in real time.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {data!.agent_logs.slice(0, 6).map((log) => (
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
    </AppShell>
  );
}
