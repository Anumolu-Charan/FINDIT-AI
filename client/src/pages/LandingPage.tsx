import { ArrowRight, CheckCircle2, SearchCheck, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ItemCard } from '../components/ItemCard';
import {
  AiAgentsSection,
  HowItWorksSection,
  LandingFooter,
} from '../components/landing/LandingSections';
import { Navbar } from '../components/Navbar';
import { apiRequest } from '../lib/api';
import { ItemRecord, PlatformStats } from '../types';

export function LandingPage() {
  const [recentItems, setRecentItems] = useState<ItemRecord[]>([]);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ items: ItemRecord[] }>('/api/items?limit=6').catch(() => ({ items: [] })),
      apiRequest<PlatformStats>('/api/items/stats').catch(() => null),
    ]).then(([itemsRes, statsRes]) => {
      if (!active) return;
      setRecentItems(itemsRes.items || []);
      setStats(statsRes);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const metrics = useMemo(
    () => [
      { label: 'Lost Items Reported', value: stats?.total_lost ?? 0, accent: 'text-rose-300' },
      { label: 'Found Items Reported', value: stats?.total_found ?? 0, accent: 'text-cyan-300' },
      { label: 'AI Matches Identified', value: stats?.total_matches ?? 0, accent: 'text-violet-300' },
      { label: 'Verified Recoveries', value: stats?.total_recovered ?? 0, accent: 'text-emerald-300' },
    ],
    [stats]
  );

  return (
    <div className="min-h-screen bg-[#050816] text-slate-100">
      <Navbar />

      <section className="relative overflow-hidden hero-grid">
        <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-violet-600/25 via-blue-600/20 to-cyan-500/20 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-semibold text-violet-200">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              Multi-Agent Lost & Found Intelligence • Powered by Gemini 3.5 Flash Lite
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
              Lost Something?{' '}
              <span className="bg-gradient-to-r from-violet-400 via-blue-400 to-cyan-300 bg-clip-text text-transparent">
                Let AI Find It.
              </span>
            </h1>

            <p className="mt-6 text-base leading-relaxed text-slate-300 sm:text-lg">
              FindIt AI coordinates four specialized AI agents to analyze item photos, match lost
              and found reports by location and visual signatures, verify true ownership privately,
              and guide safe recoveries.
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                to="/report/lost"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 px-7 py-3.5 text-sm font-semibold text-white shadow-glow transition hover:opacity-95 sm:w-auto"
              >
                <SearchCheck className="h-4 w-4" />
                Report Lost Item
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/report/found"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-7 py-3.5 text-sm font-semibold text-white transition hover:border-cyan-400/40 hover:bg-white/10 sm:w-auto"
              >
                <CheckCircle2 className="h-4 w-4 text-cyan-300" />
                Report Found Item
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-white/10 bg-[#0B1023]/70">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Live Platform Metrics (From Database)
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Real-time PostgreSQL Data
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {metrics.map((stat) => (
              <div key={stat.label} className="glass-card rounded-2xl p-5">
                <p className="text-xs font-medium text-slate-400">{stat.label}</p>
                <p className={`mt-2 text-3xl font-extrabold ${stat.accent}`}>
                  {loading ? '—' : stat.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <HowItWorksSection />
      <AiAgentsSection />

      <section id="recent-items" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">Live Feed</p>
            <h2 className="mt-2 text-3xl font-bold text-white">Recently Reported Items</h2>
          </div>
          <Link
            to="/browse"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-300 hover:text-violet-200"
          >
            Browse All Reports <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="glass-card h-80 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : recentItems.length === 0 ? (
          <div className="glass-card mt-10 rounded-2xl p-10 text-center">
            <p className="text-base font-semibold text-white">No items reported yet</p>
            <p className="mt-2 text-sm text-slate-400">
              Be the first to report a lost or found item — our AI agents are ready to analyze and match.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link to="/report/lost" className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500">
                Report Lost Item
              </Link>
              <Link to="/report/found" className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5">
                Report Found Item
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {recentItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      <LandingFooter />
    </div>
  );
}
