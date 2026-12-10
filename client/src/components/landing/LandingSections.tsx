import { Bot, Camera, Cpu, Handshake, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Logo } from '../Logo';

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
      'Gemini 3.5 Flash Lite inspects visual features, colors, and context to match lost and found items with calibrated confidence scores.',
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

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">How It Works</p>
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
  );
}

export function AiAgentsSection() {
  return (
    <section id="ai-workflow" className="border-y border-white/10 bg-[#0B1023]/60 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-300">
            Multi-Agent Architecture
          </p>
          <h2 className="mt-2 text-3xl font-bold text-white sm:text-4xl">
            Coordinated by <span className="font-mono text-cyan-300">AgentOrchestrator</span>
          </h2>
          <p className="mt-3 text-slate-400">
            Four specialized backend Gemini 3.5 Flash Lite agents collaborate sequentially with
            structured JSON schemas and strict privacy boundaries.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {AI_AGENTS.map((agent) => {
            const Icon = agent.icon;
            return (
              <div key={agent.name} className={`rounded-2xl border bg-gradient-to-b p-6 ${agent.accent}`}>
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
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#0B1023]/90 py-12">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div>
          <Logo size="sm" />
          <p className="mt-2 text-xs text-slate-400">
            Lost Something? Let AI Find It. Privacy-first multi-agent Lost & Found.
          </p>
        </div>
        <div className="flex flex-wrap gap-6 text-xs text-slate-400">
          <Link to="/browse" className="hover:text-white">Browse Items</Link>
          <Link to="/report/lost" className="hover:text-white">Report Lost</Link>
          <Link to="/report/found" className="hover:text-white">Report Found</Link>
          <Link to="/auth" className="hover:text-white">Sign In</Link>
        </div>
      </div>
    </footer>
  );
}
