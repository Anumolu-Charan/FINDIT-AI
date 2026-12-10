import { CheckCircle2, Package, SearchCheck, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import {
  AgentExecutionsPanel,
  DashboardNotificationsPanel,
  RecentActivityPanel,
} from '../components/dashboard/DashboardSections';
import { useAuth } from '../context/AuthContext';
import { primeNotificationsCache } from '../hooks/useNotifications';
import { apiRequest } from '../lib/api';
import { DashboardData } from '../types';

export function DashboardPage() {
  const { user, profile } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<DashboardData>('/api/dashboard')
      .then((res) => {
        if (!active) return;
        setData(res);
        if (user?.id && Array.isArray(res.notifications)) {
          primeNotificationsCache(user.id, res.notifications);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const kpis = useMemo(
    () => [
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
    ],
    [data]
  );

  return (
    <AppShell
      title={`Welcome back, ${profile?.full_name || 'Member'}`}
      subtitle="Real-time overview of your reports, AI matches, and agent activity."
    >
      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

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
              <p className="mt-3 text-3xl font-extrabold text-white">{loading ? '—' : kpi.value}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <RecentActivityPanel items={data?.recent_items || []} loading={loading} />
        <DashboardNotificationsPanel notifications={data?.notifications || []} />
      </div>

      <AgentExecutionsPanel logs={data?.agent_logs || []} />
    </AppShell>
  );
}
