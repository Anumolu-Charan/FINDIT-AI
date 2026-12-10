import { CheckCircle2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ItemRecord } from '../../types';

export interface PipelineResponse {
  item: ItemRecord;
  aiPipeline: {
    analysis: {
      item_name: string;
      category: string;
      color: string;
      brand: string;
      visual_features: string[];
      description: string;
    };
    matchesCreated: number;
    topConfidence: number | null;
    stages: Array<{ agent: string; stage: string; status: string; summary: string; duration_ms: number }>;
  } | null;
  aiWarning: string | null;
}

export function ReportSuccessCard({
  isFound,
  result,
  onReset,
}: {
  isFound: boolean;
  result: PipelineResponse;
  onReset: () => void;
}) {
  return (
    <div className="glass-card rounded-2xl p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-emerald-500/15 p-2.5 text-emerald-300">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">
            {isFound ? 'Found' : 'Lost'} Item Reported Successfully!
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Unique Tracking ID:{' '}
            <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono font-bold text-cyan-300">
              {result.item.tracking_code}
            </span>
          </p>
        </div>
      </div>

      {result.aiWarning && (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          {result.aiWarning}
        </div>
      )}

      {result.aiPipeline && (
        <div className="mt-6 space-y-5">
          <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-violet-200">
              <Sparkles className="h-4 w-4 text-cyan-300" />
              Agent 1 (Item Detective) Analysis
            </div>
            <p className="mt-2 text-sm text-slate-200">{result.aiPipeline.analysis.description}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {result.aiPipeline.analysis.visual_features.map((feat) => (
                <span
                  key={feat}
                  className="rounded-lg border border-white/10 bg-[#050816]/70 px-2.5 py-1 text-xs text-slate-200"
                >
                  {feat}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="text-sm font-semibold text-white">AgentOrchestrator Pipeline Log</h3>
            <div className="mt-3 space-y-2.5">
              {result.aiPipeline.stages.map((s) => (
                <div key={s.stage} className="flex items-start justify-between gap-4 text-xs">
                  <div>
                    <span className="font-semibold text-cyan-300">{s.agent}: </span>
                    <span className="text-slate-300">{s.summary}</span>
                  </div>
                  <span className="shrink-0 font-mono text-slate-500">{s.duration_ms}ms</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          to="/matches"
          className="rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          View AI Matches {result.aiPipeline?.matchesCreated ? `(${result.aiPipeline.matchesCreated})` : ''}
        </Link>
        <Link
          to="/my-reports"
          className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5"
        >
          Go to My Reports
        </Link>
        <button
          type="button"
          onClick={onReset}
          className="rounded-xl border border-white/10 px-5 py-2.5 text-sm text-slate-300 hover:bg-white/5"
        >
          Report Another Item
        </button>
      </div>
    </div>
  );
}
