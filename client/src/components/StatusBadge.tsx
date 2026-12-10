import { ItemStatus, ItemType } from '../types';

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  matched: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  verifying: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  verified: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  recovered: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  closed: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  pending: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  verification_started: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  dismissed: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
};

export function TypeBadge({ type }: { type: ItemType }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${
        type === 'lost'
          ? 'border-rose-500/30 bg-rose-500/15 text-rose-300'
          : 'border-cyan-500/30 bg-cyan-500/15 text-cyan-300'
      }`}
    >
      {type}
    </span>
  );
}

export function StatusBadge({ status }: { status: ItemStatus | string }) {
  const cls = STATUS_STYLES[status] || STATUS_STYLES.open;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function ConfidenceBadge({ score }: { score: number }) {
  const cls =
    score >= 85
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
      : score >= 70
      ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
      : 'border-violet-500/40 bg-violet-500/15 text-violet-300';

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${cls}`}>
      {score}% AI Match
    </span>
  );
}
