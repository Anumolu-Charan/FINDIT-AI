import { Search } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ItemDetailModal } from '../components/browse/ItemDetailModal';
import { ItemCard } from '../components/ItemCard';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { usePublicItems } from '../hooks/useItems';
import { ITEM_CATEGORIES, ItemRecord } from '../types';

export function BrowseItemsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [selectedItem, setSelectedItem] = useState<ItemRecord | null>(null);

  const { items, loading, error, refresh } = usePublicItems({
    typeFilter,
    categoryFilter,
    search,
    limit: 24,
  });

  const content = (
    <div className="space-y-6">
      <div className="glass-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" aria-hidden="true" />
            <label htmlFor="browse-search-input" className="sr-only">
              Search lost and found items
            </label>
            <input
              id="browse-search-input"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void refresh();
              }}
              placeholder="Search by item name, location, color, brand, or tracking code..."
              className="w-full rounded-xl border border-white/10 bg-[#050816]/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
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

            <select
              aria-label="Filter by category"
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
              type="button"
              onClick={() => void refresh()}
              className="rounded-xl bg-cyan-500/20 border border-cyan-500/30 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
            >
              Search
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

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

      {selectedItem && <ItemDetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />}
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
