import { Calendar, MapPin, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ItemCard } from '../components/ItemCard';
import { Navbar } from '../components/Navbar';
import { StatusBadge, TypeBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { ITEM_CATEGORIES, ItemRecord } from '../types';

export function BrowseItemsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [selectedItem, setSelectedItem] = useState<ItemRecord | null>(null);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (categoryFilter !== 'All') params.set('category', categoryFilter);
      if (search.trim()) params.set('search', search.trim());
      params.set('limit', '48');

      const res = await apiRequest<{ items: ItemRecord[] }>(`/api/items?${params.toString()}`);
      setItems(res.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [typeFilter, categoryFilter]);

  const content = (
    <div className="space-y-6">
      <div className="glass-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') fetchItems();
              }}
              placeholder="Search by item name, location, color, brand, or tracking code..."
              className="w-full rounded-xl border border-white/10 bg-[#050816]/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(['all', 'lost', 'found'] as const).map((t) => (
              <button
                key={t}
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

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#050816]/90 px-3 py-2 text-xs font-medium text-slate-200 focus:border-violet-500 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              onClick={fetchItems}
              className="rounded-xl bg-cyan-500/20 border border-cyan-500/30 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
            >
              Search
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="glass-card h-80 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <p className="text-base font-semibold text-white">No matching items found</p>
          <p className="mt-1 text-sm text-slate-400">Try clearing filters or searching another keyword.</p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} onSelect={setSelectedItem} />
          ))}
        </div>
      )}

      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-card relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6">
            <button
              onClick={() => setSelectedItem(null)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>

            {selectedItem.image_url && (
              <img
                src={selectedItem.image_url}
                alt={selectedItem.item_name}
                className="mb-5 h-60 w-full rounded-xl object-cover border border-white/10"
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <TypeBadge type={selectedItem.type} />
              <StatusBadge status={selectedItem.status} />
              <span className="font-mono text-xs text-slate-400">{selectedItem.tracking_code}</span>
            </div>

            <h2 className="mt-3 text-xl font-bold text-white">{selectedItem.item_name}</h2>
            <p className="mt-1 text-xs font-medium text-cyan-300">{selectedItem.category}</p>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{selectedItem.description}</p>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs">
              <div>
                <span className="text-slate-400">Color: </span>
                <span className="font-medium text-white">{selectedItem.color}</span>
              </div>
              <div>
                <span className="text-slate-400">Brand: </span>
                <span className="font-medium text-white">{selectedItem.brand || 'Not specified'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-violet-400" />
                <span className="text-slate-200">
                  {selectedItem.location}
                  {selectedItem.latitude != null && selectedItem.longitude != null && (
                    <span className="ml-1.5 font-mono text-[11px] text-cyan-300">
                      ({selectedItem.latitude.toFixed(4)}, {selectedItem.longitude.toFixed(4)})
                    </span>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                <span className="text-slate-200">
                  {selectedItem.event_date} {selectedItem.approximate_time ? `(${selectedItem.approximate_time})` : ''}
                </span>
              </div>
            </div>

            {selectedItem.ai_analysis?.visual_features?.length ? (
              <div className="mt-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI-Extracted Visual Features
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedItem.ai_analysis.visual_features.map((f) => (
                    <span key={f} className="rounded-lg bg-violet-500/15 px-2.5 py-1 text-xs text-violet-200">
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {selectedItem.type === 'found' && (
              <p className="mt-5 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs text-cyan-200">
                Private identifying details are protected and never displayed publicly. Report your lost item to run AI matching and ownership verification.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (user) {
    return (
      <AppShell title="Browse Items" subtitle="Explore public lost & found reports across the platform.">
        {content}
      </AppShell>
    );
  }

  return (
    <div className="min-h-screen bg-[#050816] text-slate-100">
      <Navbar />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white">Browse Lost & Found Items</h1>
          <p className="mt-1 text-sm text-slate-400">
            Search public reports. Private identifying details are securely isolated.
          </p>
        </div>
        {content}
      </div>
    </div>
  );
}
