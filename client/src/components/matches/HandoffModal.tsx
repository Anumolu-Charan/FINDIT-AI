import { Handshake, X } from 'lucide-react';
import { FormEvent } from 'react';
import { MatchRecord, RecoveryHandoff } from '../../types';
import { MatchHandoverChat } from '../MatchHandoverChat';
import { StatusBadge } from '../StatusBadge';

interface HandoffModalProps {
  match: MatchRecord;
  handoff: RecoveryHandoff | null;
  currentUserId: string | undefined;
  meetupLocation: string;
  meetupTime: string;
  busy: boolean;
  onMeetupLocationChange: (val: string) => void;
  onMeetupTimeChange: (val: string) => void;
  onSaveSchedule: (e: FormEvent) => void;
  onConfirmHandoff: () => void;
  onClose: () => void;
}

export function HandoffModal({
  match,
  handoff,
  currentUserId,
  meetupLocation,
  meetupTime,
  busy,
  onMeetupLocationChange,
  onMeetupTimeChange,
  onSaveSchedule,
  onConfirmHandoff,
  onClose,
}: HandoffModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Recovery handoff coordinator"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="glass-card relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close handoff coordinator"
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

        {busy && !handoff ? (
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

            <form onSubmit={onSaveSchedule} className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={meetupLocation}
                onChange={(e) => onMeetupLocationChange(e.target.value)}
                placeholder="Safe public meetup spot"
                className="rounded-xl border border-white/10 bg-[#050816]/80 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                required
                value={meetupTime}
                onChange={(e) => onMeetupTimeChange(e.target.value)}
                placeholder="Date & Time (e.g. Tomorrow 2 PM)"
                className="rounded-xl border border-white/10 bg-[#050816]/80 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
              >
                Set Meetup Plan
              </button>
            </form>

            <MatchHandoverChat
              matchId={match.id}
              currentUserId={currentUserId}
              title="Handover Coordination Chat"
            />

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
                  type="button"
                  onClick={onConfirmHandoff}
                  disabled={busy}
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
  );
}
