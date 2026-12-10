import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  Cpu,
  Handshake,
  Lock,
  SearchCheck,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ItemCard } from '../components/ItemCard';
import { Logo } from '../components/Logo';
import { Navbar } from '../components/Navbar';
import { apiRequest } from '../lib/api';
import { ItemRecord, PlatformStats } from '../types';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Report with Photo & Context',
    description:
      'Submit a lost or found report in under a minute with location, date, description, and an image. Finders add private details kept hidden from the public.',
    icon: Camera,
  },
  {
    step: '02',
    title: 'Autonomous AI Vision & Matching',
    description:
      'Gemini 2.5 Flash inspects visual features, colors, and context to match lost and found items with calibrated confidence scores.',
    icon: Sparkles,
  },
  {
    step: '03',
    title: 'Zero-Leak Ownership Verification',
    description:
      'Claimants answer AI-generated verification questions derived from the finder’s secret details without ever exposing those secrets.',
    icon: ShieldCheck,
  },
  {
    step: '04',
    title: 'Guided Safe Recovery',
    description:
      'Once verified, FindIt AI generates a handoff code and suggests a safe public meetup plan for both parties to confirm recovery.',
    icon: Handshake,
  },
];

const AI_AGENTS = [
  {
    name: 'Agent 1: Item Detective',
    role: 'Multimodal Vision Analysis',
    detail:
      'Analyzes uploaded photos with Gemini Vision to extract object type, category, colors, brand, and distinctive visual features.',
    accent: 'from-violet-500/20 to-violet-500/5 border-violet-500/30',
    icon: Camera,
  },
  {
    name: 'Agent 2: Semantic Matchmaker',
    role: 'Cross-Report Reasoning',
    detail:
      'Compares visual attributes, descriptions, locations, and chronological plausibility across open reports to surface high-confidence leads.',
    accent: 'from-blue-500/20 to-blue-500/5 border-blue-500/30',
    icon: Cpu,
  },
  {
    name: 'Agent 3: Ownership Verifier',
    role: 'Privacy-Guarded Challenge',
    detail:
      'Creates non-leading verification questions from private finder notes and semantically evaluates claimant responses before unlocking contact.',
    accent: 'from-cyan-500/20 to-cyan-500/5 border-cyan-500/30',
    icon: Lock,
  },
  {
    name: 'Agent 4: Recovery Coordinator',
    role: 'Notifications & Safe Handoff',
    detail:
      'Dispatches privacy-safe alerts, generates a unique recovery code, proposes a public handoff plan, and tracks dual-party confirmation.',
    accent: 'from-emerald-500/20 to-emerald-500/5 border-emerald-500/30',
    icon: Bot,
  },
];

export function LandingPage() {
  const [recentItems, setRecentItems] = useState<ItemRecord[]>([]);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<{ items: ItemRecord[] }>('/api/items?limit=6').catch(() => ({ items: [] })),
      apiRequest<PlatformStats>('/api/items/stats').catch(() => null),
    ]).then(([itemsRes, statsRes]) => {
      setRecentItems(itemsRes.items || []);
      setStats(statsRes);
      setLoading(false);
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#050816] text-slate-100">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden hero-grid">
        <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-violet-600/25 via-blue-600/20 to-cyan-500/20 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-semibold text-violet-200">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              Multi-Agent Lost & Found Intelligence • Powered by Gemini 2.5 Flash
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

      {/* Live Database Statistics Section */}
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
            {[
              { label: 'Lost Items Reported', value: stats?.total_lost ?? 0, accent: 'text-rose-300' },
              { label: 'Found Items Reported', value: stats?.total_found ?? 0, accent: 'text-cyan-300' },
              { label: 'AI Matches Identified', value: stats?.total_matches ?? 0, accent: 'text-violet-300' },
              { label: 'Verified Recoveries', value: stats?.total_recovered ?? 0, accent: 'text-emerald-300' },
            ].map((stat) => (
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

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
            How It Works
          </p>
          <h2 className="mt-2 text-3xl font-bold text-white sm:text-4xl">
            From Lost Report to Verified Handoff
          </h2>
          <p className="mt-3 text-slate-400">
            Designed for speed, accuracy, and strict owner privacy at every stage.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="glass-card rounded-2xl p-6 flex flex-col">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300 border border-violet-500/25">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-500">STEP {item.step}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* AI Agent Workflow Section */}
      <section id="ai-workflow" className="border-y border-white/10 bg-[#0B1023]/60 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-violet-300">
                Multi-Agent Architecture
              </p>
              <h2 className="mt-2 text-3xl font-bold text-white sm:text-4xl">
                Coordinated by <span className="font-mono text-cyan-300">AgentOrchestrator</span>
              </h2>
              <p className="mt-3 text-slate-400">
                Four specialized backend Gemini 2.5 Flash agents collaborate sequentially with
                structured JSON schemas and strict privacy boundaries.
              </p>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {AI_AGENTS.map((agent) => {
              const Icon = agent.icon;
              return (
                <div
                  key={agent.name}
                  className={`rounded-2xl border bg-gradient-to-b p-6 ${agent.accent}`}
                >
                  <Icon className="h-6 w-6 text-white" />
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-300">
                    {agent.role}
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-white">{agent.name}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">{agent.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recently Reported Items */}
      <section id="recent-items" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
              Live Feed
            </p>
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
              <Link
                to="/report/lost"
                className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
              >
                Report Lost Item
              </Link>
              <Link
                to="/report/found"
                className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5"
              >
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

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#0B1023]/90 py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <Logo size="sm" />
            <p className="mt-2 text-xs text-slate-400">
              Lost Something? Let AI Find It. Privacy-first multi-agent Lost & Found.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-slate-400">
            <Link to="/browse" className="hover:text-white">
              Browse Items
            </Link>
            <Link to="/report/lost" className="hover:text-white">
              Report Lost
            </Link>
            <Link to="/report/found" className="hover:text-white">
              Report Found
            </Link>
            <Link to="/auth" className="hover:text-white">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
