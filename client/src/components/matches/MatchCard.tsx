import { Handshake, ShieldCheck } from 'lucide-react';
import { MatchRecord } from '../../types';
import { MatchHandoverChat } from '../MatchHandoverChat';
import { ConfidenceBadge, StatusBadge } from '../StatusBadge';

interface MatchCardProps {
  match: MatchRecord;
  currentUserId: string | undefined;
  onStartVerification: (match: MatchRecord) => void;
  onOpenHandoff: (match: MatchRecord) => void;
  onDismiss: (matchId: string) => void;
}

export function MatchCard({
  match,
  currentUserId,
  onStartVerification,
  onOpenHandoff,
  onDismiss,
}: MatchCardProps) {
  const isLostOwner = match.lost_item.user_id === currentUserId;
  const canVerify =
    isLostOwner &&
    (match.status === 'pending' ||
      match.status === 'verification_started' ||
      match.status === 'rejected');
  const isVerifiedOrRecovered = match.status === 'verified' || match.status === 'recovered';

  return (
    <div className="glass-card rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <ConfidenceBadge score={match.confidence_score} />
          <StatusBadge status={match.status} />
        </div>
        <span className="text-xs text-slate-400">
          Your Role: <strong className="text-white">{isLostOwner ? 'Lost Item Owner' : 'Finder'}</strong>
        </span>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        {[
          { label: 'Lost Report', item: match.lost_item },
          { label: 'Found Report', item: match.found_item },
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
        <p className="mt-1 text-sm text-slate-200">{match.match_reasoning}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {match.matching_factors.map((f) => (
            <span
              key={f}
              className="rounded-md bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 text-[11px] text-emerald-200"
            >
              + {f}
            </span>
          ))}
          {match.discrepancies.map((d) => (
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
            type="button"
            onClick={() => onStartVerification(match)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2.5 text-xs font-semibold text-white shadow-glow"
          >
            <ShieldCheck className="h-4 w-4" />
            {match.status === 'verification_started'
              ? 'Continue Ownership Verification'
              : 'Verify Ownership (Agent 3)'}
          </button>
        )}

        {!isLostOwner && match.status === 'pending' && (
          <span className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs text-slate-300">
            Waiting for lost item owner to complete verification
          </span>
        )}

        {isVerifiedOrRecovered && (
          <button
            type="button"
            onClick={() => onOpenHandoff(match)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <Handshake className="h-4 w-4" />
            {match.status === 'recovered' ? 'View Completed Handoff' : 'Coordinate Safe Recovery (Agent 4)'}
          </button>
        )}

        {match.status === 'pending' && (
          <button
            type="button"
            onClick={() => onDismiss(match.id)}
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
          <MatchHandoverChat matchId={match.id} currentUserId={currentUserId} />
        </div>
      )}
    </div>
  );
}
