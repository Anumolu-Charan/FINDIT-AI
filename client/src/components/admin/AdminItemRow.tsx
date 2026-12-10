import { MapPin, Sparkles, Trash2 } from 'lucide-react';
import { AdminItemRecord } from '../../types';
import { StatusBadge, TypeBadge } from '../StatusBadge';

interface AdminItemRowProps {
  item: AdminItemRecord;
  isConfirming: boolean;
  isDeleting: boolean;
  onRequestDelete: (id: string) => void;
  onConfirmDelete: (item: AdminItemRecord) => void;
  onCancelDelete: () => void;
}

export function AdminItemRow({
  item,
  isConfirming,
  isDeleting,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}: AdminItemRowProps) {
  const vf = item.verification_flags;

  return (
    <article className="glass-card rounded-2xl p-5 transition hover:border-white/20">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div className="flex gap-4">
          {item.image_url ? (
            <img
              src={item.image_url}
              alt={item.item_name}
              className="h-20 w-20 shrink-0 rounded-xl border border-white/10 object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.02] text-[11px] text-slate-500">
              No Photo
            </div>
          )}

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <TypeBadge type={item.type} />
              <StatusBadge status={item.status} />
              <span className="font-mono text-xs text-slate-400">{item.tracking_code}</span>
              {vf.ai_analyzed && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] text-violet-300">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  AI Analyzed
                </span>
              )}
            </div>

            <h2 className="text-base font-bold text-white">{item.item_name}</h2>
            <p className="text-xs text-slate-300 line-clamp-2">{item.description}</p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span>
                Reporter:{' '}
                <strong className="text-slate-200">{item.reporter?.full_name || 'Unknown'}</strong> (
                {item.reporter?.email || item.user_id})
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                {item.location}
                {item.latitude != null && item.longitude != null && (
                  <span className="font-mono text-[11px] text-cyan-300">
                    ({item.latitude.toFixed(4)}, {item.longitude.toFixed(4)})
                  </span>
                )}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {item.type === 'found' && (
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                    vf.has_private_details
                      ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                      : 'border border-rose-500/30 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  {vf.has_private_details ? 'Private Details Set' : 'Missing Private Details'}
                </span>
              )}

              {vf.match_count > 0 && (
                <span className="rounded-md border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-[11px] text-cyan-200">
                  {vf.match_count} AI {vf.match_count === 1 ? 'Match' : 'Matches'}
                </span>
              )}

              {vf.flags
                .filter((f) => f !== 'Missing Private Details')
                .map((flag) => {
                  const isAlert =
                    flag === 'Failed Verification' ||
                    flag === 'No Photo' ||
                    flag === 'Pending AI Analysis';
                  return (
                    <span
                      key={flag}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        isAlert
                          ? 'border border-amber-500/30 bg-amber-500/15 text-amber-200'
                          : 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                      }`}
                    >
                      {flag}
                      {flag === 'Verified Ownership' && vf.latest_ai_score !== null
                        ? ` (${vf.latest_ai_score}%)`
                        : ''}
                    </span>
                  );
                })}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isConfirming ? (
            <>
              <button
                type="button"
                onClick={() => onConfirmDelete(item)}
                disabled={isDeleting}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {isDeleting ? 'Removing...' : 'Confirm Remove'}
              </button>
              <button
                type="button"
                onClick={onCancelDelete}
                disabled={isDeleting}
                className="rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onRequestDelete(item.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Remove Post
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
