import { AlertCircle, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminItemRow } from '../components/admin/AdminItemRow';
import { AppShell } from '../components/AppShell';
import { useDebounce } from '../hooks/useDebounce';
import { apiRequest } from '../lib/api';
import { AdminItemRecord } from '../types';

export function AdminPage() {
  const [items, setItems] = useState<AdminItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ items: AdminItemRecord[] }>('/api/admin/items?limit=50');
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

  const handleDelete = useCallback(async (item: AdminItemRecord) => {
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
  }, []);

  const filteredItems = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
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
  }, [items, debouncedSearch, typeFilter, flaggedOnly]);

  const summary = useMemo(() => {
    const total = items.length;
    const verified = items.filter((i) => i.verification_flags.verification_status === 'passed').length;
    const flagged = items.filter((i) =>
      i.verification_flags.flags.some((f) =>
        ['No Photo', 'Missing Private Details', 'Failed Verification'].includes(f)
      )
    ).length;
    const pinned = items.filter((i) => i.latitude != null && i.longitude != null).length;
    return [
      { label: 'Total Reports', value: total, tone: 'text-white' },
      { label: 'Verified Ownership', value: verified, tone: 'text-emerald-300' },
      { label: 'Flagged for Review', value: flagged, tone: 'text-amber-300' },
      { label: 'Map-Pinned Items', value: pinned, tone: 'text-cyan-300' },
    ];
  }, [items]);

  return (
    <AppShell
      title="Admin Moderation"
      subtitle="Audit all lost & found reports, inspect verification flags, and remove fake or spam posts."
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summary.map((stat) => (
            <div key={stat.label} className="glass-card rounded-2xl p-4">
              <p className="text-xs text-slate-400">{stat.label}</p>
              <p className={`mt-1 text-2xl font-bold ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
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
            {filteredItems.map((item) => (
              <AdminItemRow
                key={item.id}
                item={item}
                isConfirming={confirmDeleteId === item.id}
                isDeleting={deletingId === item.id}
                onRequestDelete={setConfirmDeleteId}
                onConfirmDelete={(target) => void handleDelete(target)}
                onCancelDelete={() => setConfirmDeleteId(null)}
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
