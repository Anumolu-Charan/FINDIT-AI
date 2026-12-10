import { Lock, RefreshCw, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { StatusBadge, TypeBadge } from '../components/StatusBadge';
import { useMyItems } from '../hooks/useItems';
import { apiRequest } from '../lib/api';

export function MyReportsPage() {
  const { items, setItems, loading, error, refresh } = useMyItems();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const reAnalyze = useCallback(
    async (id: string) => {
      setBusyId(id);
      setMessage(null);
      try {
        await apiRequest(`/api/items/${id}/analyze`, { method: 'POST' });
        setMessage('AI analysis & matching refreshed.');
        await refresh();
      } catch (err) {
        setMessage(err instanceof Error ? err.message : 'AI analysis failed');
      } finally {
        setBusyId(null);
      }
    },
    [refresh]
  );

  const deleteItem = useCallback(
    async (id: string) => {
      if (!confirm('Delete this report permanently?')) return;
      setBusyId(id);
      try {
        await apiRequest(`/api/items/${id}`, { method: 'DELETE' });
        setItems((prev) => prev.filter((i) => i.id !== id));
      } finally {
        setBusyId(null);
      }
    },
    [setItems]
  );

  return (
    <AppShell title="My Reports" subtitle="Manage your lost and found item reports and trigger AI re-matching.">
      {message && (
        <div role="status" className="mb-5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3.5 text-xs text-cyan-200">
          {message}
        </div>
      )}

      {error && (
        <div role="alert" className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="glass-card h-36 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center text-sm text-slate-400">
          You haven’t submitted any reports yet.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const priv = Array.isArray(item.item_private_details)
              ? item.item_private_details[0]?.private_details
              : item.item_private_details?.private_details;

            return (
              <div key={item.id} className="glass-card rounded-2xl p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex gap-4">
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.item_name}
                        className="h-24 w-24 shrink-0 rounded-xl object-cover border border-white/10"
                      />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <TypeBadge type={item.type} />
                        <StatusBadge status={item.status} />
                        <span className="font-mono text-xs text-slate-400">{item.tracking_code}</span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-white">{item.item_name}</h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {item.category} • {item.location} • {item.event_date}
                      </p>
                      <p className="mt-2 text-xs text-slate-300">{item.description}</p>

                      {priv && (
                        <div className="mt-3 flex items-start gap-1.5 rounded-lg border border-cyan-500/25 bg-cyan-500/5 px-3 py-2 text-xs text-cyan-200">
                          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>
                            <strong>Your Private Verification Note:</strong> {priv}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void reAnalyze(item.id)}
                      disabled={busyId === item.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${busyId === item.id ? 'animate-spin' : ''}`} />
                      Run AI Match
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteItem(item.id)}
                      disabled={busyId === item.id}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
