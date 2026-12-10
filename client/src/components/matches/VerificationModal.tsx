import { AlertCircle, CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { FormEvent } from 'react';
import { MatchRecord, VerificationEvaluation, VerificationSession } from '../../types';

interface VerificationModalProps {
  match: MatchRecord;
  session: VerificationSession | null;
  answers: Record<string, string>;
  evaluation: VerificationEvaluation | null;
  loading: boolean;
  onAnswerChange: (questionId: string, value: string) => void;
  onSubmit: (e: FormEvent) => void;
  onProceedToHandoff: () => void;
  onClose: () => void;
}

export function VerificationModal({
  match,
  session,
  answers,
  evaluation,
  loading,
  onAnswerChange,
  onSubmit,
  onProceedToHandoff,
  onClose,
}: VerificationModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ownership verification"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="glass-card relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close verification modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-cyan-300">
          <ShieldCheck className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">
            Agent 3: Ownership Verification
          </span>
        </div>
        <h2 className="mt-2 text-xl font-bold text-white">
          Verify Ownership for {match.found_item.item_name}
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Answer these questions generated from the finder’s private identifying notes.
        </p>

        {loading && !session ? (
          <div className="py-12 text-center text-sm text-slate-300">
            Generating privacy-preserving verification questions...
          </div>
        ) : evaluation ? (
          <div className="mt-5 space-y-4">
            <div
              className={`rounded-xl border p-4 ${
                evaluation.passed
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-100'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {evaluation.passed ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-300" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-rose-300" />
                )}
                {evaluation.passed ? 'Ownership Verified!' : 'Verification Failed'} ({evaluation.ai_score}%)
              </div>
              <p className="mt-2 text-sm">{evaluation.ai_feedback}</p>
            </div>

            {evaluation.passed && (
              <button
                type="button"
                onClick={onProceedToHandoff}
                className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                Open Recovery Handoff Coordinator
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            {session?.questions.map((q, idx) => (
              <div key={q.id} className="rounded-xl border border-white/10 bg-[#050816]/70 p-4">
                <label className="block text-sm font-medium text-white">
                  {idx + 1}. {q.question}
                </label>
                <p className="mt-1 text-xs text-slate-400">Hint: {q.hint}</p>
                <textarea
                  required
                  rows={2}
                  value={answers[q.id] || ''}
                  onChange={(e) => onAnswerChange(q.id, e.target.value)}
                  placeholder="Type your detailed answer..."
                  className="mt-2.5 w-full rounded-lg border border-white/10 bg-[#0B1023] p-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
            ))}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {loading ? 'Evaluating Responses with Gemini...' : 'Submit Answers for Verification'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
