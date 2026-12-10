import { AlertCircle, Sparkles } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { HandoffModal } from '../components/matches/HandoffModal';
import { MatchCard } from '../components/matches/MatchCard';
import { VerificationModal } from '../components/matches/VerificationModal';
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

  const [verifyMatch, setVerifyMatch] = useState<MatchRecord | null>(null);
  const [session, setSession] = useState<VerificationSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [evaluation, setEvaluation] = useState<VerificationEvaluation | null>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);

  const [handoffMatch, setHandoffMatch] = useState<MatchRecord | null>(null);
  const [handoff, setHandoff] = useState<RecoveryHandoff | null>(null);
  const [meetupLocation, setMeetupLocation] = useState('');
  const [meetupTime, setMeetupTime] = useState('');
  const [handoffBusy, setHandoffBusy] = useState(false);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ matches: MatchRecord[] }>('/api/matches');
      setMatches(res.matches || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load matches');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  const openVerification = useCallback(async (match: MatchRecord) => {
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
  }, []);

  const submitVerification = useCallback(
    async (e: FormEvent) => {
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
    },
    [answers, loadMatches, session, verifyMatch]
  );

  const openHandoff = useCallback(async (match: MatchRecord) => {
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
  }, []);

  const saveSchedule = useCallback(
    async (e: FormEvent) => {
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
    },
    [handoff, meetupLocation, meetupTime]
  );

  const confirmHandoff = useCallback(async () => {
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
  }, [handoff, loadMatches]);

  const dismissMatch = useCallback(
    async (matchId: string) => {
      try {
        await apiRequest(`/api/matches/${matchId}/dismiss`, { method: 'POST' });
        await loadMatches();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not dismiss match');
      }
    },
    [loadMatches]
  );

  return (
    <AppShell
      title="AI Matches & Recovery"
      subtitle="Review Matchmaker leads, complete Ownership Verification, and coordinate safe recovery."
    >
      {error && (
        <div role="alert" className="mb-6 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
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
          {matches.map((m) => (
            <MatchCard
              key={m.id}
              match={m}
              currentUserId={user?.id}
              onStartVerification={openVerification}
              onOpenHandoff={openHandoff}
              onDismiss={dismissMatch}
            />
          ))}
        </div>
      )}

      {verifyMatch && (
        <VerificationModal
          match={verifyMatch}
          session={session}
          answers={answers}
          evaluation={evaluation}
          loading={verifyLoading}
          onAnswerChange={(id, val) => setAnswers((prev) => ({ ...prev, [id]: val }))}
          onSubmit={submitVerification}
          onProceedToHandoff={() => {
            const m = verifyMatch;
            setVerifyMatch(null);
            void openHandoff(m);
          }}
          onClose={() => setVerifyMatch(null)}
        />
      )}

      {handoffMatch && (
        <HandoffModal
          match={handoffMatch}
          handoff={handoff}
          currentUserId={user?.id}
          meetupLocation={meetupLocation}
          meetupTime={meetupTime}
          busy={handoffBusy}
          onMeetupLocationChange={setMeetupLocation}
          onMeetupTimeChange={setMeetupTime}
          onSaveSchedule={saveSchedule}
          onConfirmHandoff={confirmHandoff}
          onClose={() => setHandoffMatch(null)}
        />
      )}
    </AppShell>
  );
}
