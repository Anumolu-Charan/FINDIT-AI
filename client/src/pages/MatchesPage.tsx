import {
  AlertCircle,
  CheckCircle2,
  Handshake,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { MatchHandoverChat } from '../components/MatchHandoverChat';
import { ConfidenceBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import {
  MatchRecord,
  RecoveryHandoff,
  VerificationEvaluation,
  VerificationSession,
} from '../types';

export function MatchesPage() {
  const { user } = useAuth();
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Verification modal state
  const [verifyMatch, setVerifyMatch] = useState<MatchRecord | null>(null);
  const [session, setSession] = useState<VerificationSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [evaluation, setEvaluation] = useState<VerificationEvaluation | null>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);

  // Recovery handoff modal state
  const [handoffMatch, setHandoffMatch] = useState<MatchRecord | null>(null);
  const [handoff, setHandoff] = useState<RecoveryHandoff | null>(null);
  const [meetupLocation, setMeetupLocation] = useState('');
  const [meetupTime, setMeetupTime] = useState('');
  const [handoffBusy, setHandoffBusy] = useState(false);

  const loadMatches = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ matches: MatchRecord[] }>('/api/matches');
      setMatches(res.matches || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load matches');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  const openVerification = async (match: MatchRecord) => {
    setVerifyMatch(match);
    setEvaluation(null);
    setAnswers({});
    setVerifyLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ session: VerificationSession }>(
        `/api/matches/${match.id}/verify/start`,
        { method: 'POST' }
      );
      setSession(res.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start verification');
      setVerifyMatch(null);
    } finally {
      setVerifyLoading(false);
    }
  };

  const submitVerification = async (e: FormEvent) => {
    e.preventDefault();
    if (!verifyMatch || !session) return;
    setVerifyLoading(true);
    setError(null);
    try {
      const payload = {
        answers: session.questions.map((q) => ({
          question_id: q.id,
          answer: answers[q.id] || '',
        })),
      };
      const res = await apiRequest<{
        session: VerificationSession;
        evaluation: VerificationEvaluation;
      }>(`/api/matches/${verifyMatch.id}/verify/submit`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSession(res.session);
      setEvaluation(res.evaluation);
      await loadMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate answers');
    } finally {
      setVerifyLoading(false);
    }
  };

  const openHandoff = async (match: MatchRecord) => {
    setHandoffMatch(match);
    setHandoffBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ handoff: RecoveryHandoff | null }>(
        `/api/recovery/match/${match.id}`
      );
      setHandoff(res.handoff);
      setMeetupLocation(res.handoff?.meetup_location || '');
      setMeetupTime(res.handoff?.meetup_time || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load recovery handoff');
    } finally {
      setHandoffBusy(false);
    }
  };

  const saveSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!handoff) return;
    setHandoffBusy(true);
    try {
      const res = await apiRequest<{ handoff: RecoveryHandoff }>(
        `/api/recovery/${handoff.id}/schedule`,
        {
          method: 'PATCH',
          body: JSON.stringify({ meetup_location: meetupLocation, meetup_time: meetupTime }),
        }
      );
      setHandoff(res.handoff);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save schedule');
    } finally {
      setHandoffBusy(false);
    }
  };

  const confirmHandoff = async () => {
    if (!handoff) return;
    setHandoffBusy(true);
    try {
      const res = await apiRequest<{ handoff: RecoveryHandoff }>(
        `/api/recovery/${handoff.id}/confirm`,
        { method: 'POST' }
      );
      setHandoff(res.handoff);
      await loadMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm handoff');
    } finally {
      setHandoffBusy(false);
    }
  };

  const dismissMatch = async (matchId: string) => {
    try {
      await apiRequest(`/api/matches/${matchId}/dismiss`, { method: 'POST' });
      await loadMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not dismiss match');
    }
  };

  return (
    <AppShell
      title="AI Matches & Recovery"
      subtitle="Review Matchmaker leads, complete Ownership Verification, and coordinate safe recovery."
    >
      {error && (
        <div className="mb-6 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="glass-card h-52 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-violet-400" />
          <h2 className="mt-3 text-lg font-semibold text-white">No AI matches yet</h2>
          <p className="mt-1 text-sm text-slate-400">
            Whenever a lost and found report align visually and contextually, MatchmakerAgent surfaces them here.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((m) => {
            const isLostOwner = m.lost_item.user_id === user?.id;
            const canVerify =
              isLostOwner && (m.status === 'pending' || m.status === 'verification_started' || m.status === 'rejected');
            const isVerifiedOrRecovered = m.status === 'verified' || m.status === 'recovered';

            return (
              <div key={m.id} className="glass-card rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <ConfidenceBadge score={m.confidence_score} />
                    <StatusBadge status={m.status} />
                  </div>
                  <span className="text-xs text-slate-400">
                    Your Role: <strong className="text-white">{isLostOwner ? 'Lost Item Owner' : 'Finder'}</strong>
                  </span>
                </div>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  {[
                    { label: 'Lost Report', item: m.lost_item },
                    { label: 'Found Report', item: m.found_item },
                  ].map(({ label, item }) => (
                    <div key={item.id} className="flex gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
                      {item.image_url && (
                        <img
                          src={item.image_url}
                          alt={item.item_name}
                          className="h-20 w-20 shrink-0 rounded-xl object-cover border border-white/10"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                          {label} • {item.tracking_code}
                        </p>
                        <h3 className="mt-0.5 truncate text-base font-bold text-white">{item.item_name}</h3>
                        <p className="mt-1 text-xs text-slate-400">
                          {item.location} • {item.event_date}
                        </p>
                        <p className="mt-1.5 line-clamp-2 text-xs text-slate-300">{item.description}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border border-violet-500/20 bg-violet-500/5 p-4">
                  <p className="text-xs font-semibold text-violet-300">Matchmaker AI Reasoning</p>
                  <p className="mt-1 text-sm text-slate-200">{m.match_reasoning}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {m.matching_factors.map((f) => (
                      <span
                        key={f}
                        className="rounded-md bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 text-[11px] text-emerald-200"
                      >
                        + {f}
                      </span>
                    ))}
                    {m.discrepancies.map((d) => (
                      <span
                        key={d}
                        className="rounded-md bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 text-[11px] text-amber-200"
                      >
                        ! {d}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  {canVerify && (
                    <button
                      onClick={() => openVerification(m)}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2.5 text-xs font-semibold text-white shadow-glow"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {m.status === 'verification_started'
                        ? 'Continue Ownership Verification'
                        : 'Verify Ownership (Agent 3)'}
                    </button>
                  )}

                  {!isLostOwner && m.status === 'pending' && (
                    <span className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs text-slate-300">
                      Waiting for lost item owner to complete verification
                    </span>
                  )}

                  {isVerifiedOrRecovered && (
                    <button
                      onClick={() => openHandoff(m)}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <Handshake className="h-4 w-4" />
                      {m.status === 'recovered' ? 'View Completed Handoff' : 'Coordinate Safe Recovery (Agent 4)'}
                    </button>
                  )}

                  {m.status === 'pending' && (
                    <button
                      onClick={() => dismissMatch(m.id)}
                      className="rounded-xl border border-white/10 px-4 py-2.5 text-xs text-slate-400 hover:bg-white/5 hover:text-white"
                    >
                      Not My Item
                    </button>
                  )}
                </div>

                {isVerifiedOrRecovered && (
                  <div className="mt-5 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-emerald-300">
                        <Handshake className="h-4 w-4" aria-hidden="true" />
                        <span className="text-xs font-semibold uppercase tracking-wider">
                          Recovery Handover Unlocked
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Verified match • Safe coordination enabled
                      </span>
                    </div>
                    <MatchHandoverChat matchId={m.id} currentUserId={user?.id} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Agent 3 Verification Modal */}
      {verifyMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-card relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6">
            <button
              onClick={() => setVerifyMatch(null)}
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
              Verify Ownership for {verifyMatch.found_item.item_name}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Answer these questions generated from the finder’s private identifying notes.
            </p>

            {verifyLoading && !session ? (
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
                    onClick={() => {
                      const m = verifyMatch;
                      setVerifyMatch(null);
                      openHandoff(m);
                    }}
                    className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-500"
                  >
                    Open Recovery Handoff Coordinator
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={submitVerification} className="mt-5 space-y-4">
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
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Type your detailed answer..."
                      className="mt-2.5 w-full rounded-lg border border-white/10 bg-[#0B1023] p-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                    />
                  </div>
                ))}
                <button
                  type="submit"
                  disabled={verifyLoading}
                  className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 py-3 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {verifyLoading ? 'Evaluating Responses with Gemini...' : 'Submit Answers for Verification'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Agent 4 Recovery Handoff Modal */}
      {handoffMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-card relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6">
            <button
              onClick={() => setHandoffMatch(null)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-emerald-300">
              <Handshake className="h-5 w-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Agent 4: Safe Recovery Coordinator
              </span>
            </div>

            {handoffBusy && !handoff ? (
              <p className="py-10 text-center text-sm text-slate-400">Loading handoff details...</p>
            ) : handoff ? (
              <div className="mt-4 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                  <div>
                    <p className="text-xs text-emerald-200">Verified Handoff Code</p>
                    <p className="font-mono text-2xl font-extrabold text-white">{handoff.handoff_code}</p>
                  </div>
                  <StatusBadge status={handoff.status} />
                </div>

                {handoff.suggested_meetup_plan && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-slate-300">
                    <strong className="text-cyan-300">AI Safety Recommendation: </strong>
                    {handoff.suggested_meetup_plan}
                  </div>
                )}

                <form onSubmit={saveSchedule} className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={meetupLocation}
                    onChange={(e) => setMeetupLocation(e.target.value)}
                    placeholder="Safe public meetup spot"
                    className="rounded-xl border border-white/10 bg-[#050816]/80 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    required
                    value={meetupTime}
                    onChange={(e) => setMeetupTime(e.target.value)}
                    placeholder="Date & Time (e.g. Tomorrow 2 PM)"
                    className="rounded-xl border border-white/10 bg-[#050816]/80 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={handoffBusy}
                    className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
                  >
                    Set Meetup Plan
                  </button>
                </form>

                {/* Coordination Chat */}
                <MatchHandoverChat
                  matchId={handoffMatch.id}
                  currentUserId={user?.id}
                  title="Handover Coordination Chat"
                />

                {/* Dual Party Confirmation */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <div className="flex gap-4 text-xs text-slate-300">
                    <span>
                      Owner Confirmed:{' '}
                      <strong className={handoff.claimant_confirmed ? 'text-emerald-300' : 'text-slate-400'}>
                        {handoff.claimant_confirmed ? 'Yes' : 'Pending'}
                      </strong>
                    </span>
                    <span>
                      Finder Confirmed:{' '}
                      <strong className={handoff.finder_confirmed ? 'text-emerald-300' : 'text-slate-400'}>
                        {handoff.finder_confirmed ? 'Yes' : 'Pending'}
                      </strong>
                    </span>
                  </div>

                  {handoff.status !== 'completed' && (
                    <button
                      onClick={confirmHandoff}
                      disabled={handoffBusy}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      Confirm Item Handed Over
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-slate-400">No handoff record found yet.</p>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
