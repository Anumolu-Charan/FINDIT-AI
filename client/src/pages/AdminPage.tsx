import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { StatusBadge, TypeBadge } from '../components/StatusBadge';
import { apiRequest } from '../lib/api';
import { AdminItemRecord } from '../types';

export function AdminPage() {
  const [items, setItems] = useState<AdminItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ items: AdminItemRecord[] }>('/api/admin/items');
      setItems(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load moderation queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleDelete = async (item: AdminItemRecord) => {
    setDeletingId(item.id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/items/${item.id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setConfirmDeleteId(null);
      setNotice(`Removed report ${item.tracking_code} (${item.item_name}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (flaggedOnly) {
        const hasAlert = item.verification_flags.flags.some((f) =>
          ['No Photo', 'Missing Private Details', 'Failed Verification', 'Pending AI Analysis'].includes(f)
        );
        if (!hasAlert) return false;
      }
      if (!q) return true;
      return (
        item.item_name.toLowerCase().includes(q) ||
        item.tracking_code.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        (item.reporter?.email || '').toLowerCase().includes(q) ||
        (item.reporter?.full_name || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, typeFilter, flaggedOnly]);

  const summary = useMemo(() => {
    const total = items.length;
    const verified = items.filter((i) => i.verification_flags.verification_status === 'passed').length;
    const flagged = items.filter((i) =>
      i.verification_flags.flags.some((f) =>
        ['No Photo', 'Missing Private Details', 'Failed Verification'].includes(f)
      )
    ).length;
    const pinned = items.filter((i) => i.latitude != null && i.longitude != null).length;
    return { total, verified, flagged, pinned };
  }, [items]);

  return (
    <AppShell
      title="Admin Moderation"
      subtitle="Audit all lost & found reports, inspect verification flags, and remove fake or spam posts."
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total Reports', value: summary.total, tone: 'text-white' },
            { label: 'Verified Ownership', value: summary.verified, tone: 'text-emerald-300' },
            { label: 'Flagged for Review', value: summary.flagged, tone: 'text-amber-300' },
            { label: 'Map-Pinned Items', value: summary.pinned, tone: 'text-cyan-300' },
          ].map((stat) => (
            <div key={stat.label} className="glass-card rounded-2xl p-4">
              <p className="text-xs text-slate-400">{stat.label}</p>
              <p className={`mt-1 text-2xl font-bold ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="glass-card rounded-2xl p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" aria-hidden="true" />
              <label htmlFor="admin-search" className="sr-only">
                Search reports by item, tracking code, location, or reporter
              </label>
              <input
                id="admin-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item, tracking code, location, or reporter email..."
                className="w-full rounded-xl border border-white/10 bg-[#050816]/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'lost', 'found'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize transition ${
                    typeFilter === t
                      ? 'bg-violet-600 text-white'
                      : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {t}
                </button>
              ))}

              <button
                type="button"
                aria-pressed={flaggedOnly}
                onClick={() => setFlaggedOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  flaggedOnly
                    ? 'border border-amber-500/40 bg-amber-500/20 text-amber-200'
                    : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Flagged Only
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass-card h-36 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center text-sm text-slate-400">
            No reports match your current moderation filters.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredItems.map((item) => {
              const vf = item.verification_flags;
              const isConfirming = confirmDeleteId === item.id;

              return (
                <article
                  key={item.id}
                  className="glass-card rounded-2xl p-5 transition hover:border-white/20"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="flex gap-4">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.item_name}
                          className="h-20 w-20 shrink-0 rounded-xl border border-white/10 object-cover"
                        />
                      ) : (
                        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.02] text-[11px] text-slate-500">
                          No Photo
                        </div>
                      )}

                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <TypeBadge type={item.type} />
                          <StatusBadge status={item.status} />
                          <span className="font-mono text-xs text-slate-400">{item.tracking_code}</span>
                          {vf.ai_analyzed && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] text-violet-300">
                              <Sparkles className="h-3 w-3" aria-hidden="true" />
                              AI Analyzed
                            </span>
                          )}
                        </div>

                        <h2 className="text-base font-bold text-white">{item.item_name}</h2>
                        <p className="text-xs text-slate-300 line-clamp-2">{item.description}</p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                          <span>
                            Reporter:{' '}
                            <strong className="text-slate-200">
                              {item.reporter?.full_name || 'Unknown'}
                            </strong>{' '}
                            ({item.reporter?.email || item.user_id})
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                            {item.location}
                            {item.latitude != null && item.longitude != null && (
                              <span className="font-mono text-[11px] text-cyan-300">
                                ({item.latitude.toFixed(4)}, {item.longitude.toFixed(4)})
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {item.type === 'found' && (
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                vf.has_private_details
                                  ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                                  : 'border border-rose-500/30 bg-rose-500/15 text-rose-200'
                              }`}
                            >
                              {vf.has_private_details ? 'Private Details Set' : 'Missing Private Details'}
                            </span>
                          )}

                          {vf.match_count > 0 && (
                            <span className="rounded-md border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-[11px] text-cyan-200">
                              {vf.match_count} AI {vf.match_count === 1 ? 'Match' : 'Matches'}
                            </span>
                          )}

                          {vf.flags
                            .filter((f) => f !== 'Missing Private Details')
                            .map((flag) => {
                              const isAlert =
                                flag === 'Failed Verification' ||
                                flag === 'No Photo' ||
                                flag === 'Pending AI Analysis';
                              return (
                                <span
                                  key={flag}
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                    isAlert
                                      ? 'border border-amber-500/30 bg-amber-500/15 text-amber-200'
                                      : 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                                  }`}
                                >
                                  {flag}
                                  {flag === 'Verified Ownership' && vf.latest_ai_score !== null
                                    ? ` (${vf.latest_ai_score}%)`
                                    : ''}
                                </span>
                              );
                            })}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            disabled={deletingId === item.id}
                            className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                          >
                            {deletingId === item.id ? 'Removing...' : 'Confirm Remove'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={deletingId === item.id}
                            className="rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300 hover:bg-white/5"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove Post
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
