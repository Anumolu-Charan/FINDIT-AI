import { Calendar, MapPin, Sparkles, X } from 'lucide-react';
import { ItemRecord } from '../../types';
import { StatusBadge, TypeBadge } from '../StatusBadge';

export function ItemDetailModal({
  item,
  onClose,
}: {
  item: ItemRecord;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.item_name}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="glass-card relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close item details"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>

        {item.image_url && (
          <img
            src={item.image_url}
            alt={item.item_name}
            className="mb-5 h-60 w-full rounded-xl object-cover border border-white/10"
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={item.type} />
          <StatusBadge status={item.status} />
          <span className="font-mono text-xs text-slate-400">{item.tracking_code}</span>
        </div>

        <h2 className="mt-3 text-xl font-bold text-white">{item.item_name}</h2>
        <p className="mt-1 text-xs font-medium text-cyan-300">{item.category}</p>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">{item.description}</p>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs">
          <div>
            <span className="text-slate-400">Color: </span>
            <span className="font-medium text-white">{item.color}</span>
          </div>
          <div>
            <span className="text-slate-400">Brand: </span>
            <span className="font-medium text-white">{item.brand || 'Not specified'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-violet-400" />
            <span className="text-slate-200">
              {item.location}
              {item.latitude != null && item.longitude != null && (
                <span className="ml-1.5 font-mono text-[11px] text-cyan-300">
                  ({item.latitude.toFixed(4)}, {item.longitude.toFixed(4)})
                </span>
              )}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-cyan-400" />
            <span className="text-slate-200">
              {item.event_date} {item.approximate_time ? `(${item.approximate_time})` : ''}
            </span>
          </div>
        </div>

        {item.ai_analysis?.visual_features?.length ? (
          <div className="mt-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-300">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Extracted Visual Features
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {item.ai_analysis.visual_features.map((f) => (
                <span key={f} className="rounded-lg bg-violet-500/15 px-2.5 py-1 text-xs text-violet-200">
                  {f}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {item.type === 'found' && (
          <p className="mt-5 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs text-cyan-200">
            Private identifying details are protected and never displayed publicly. Report your lost item to run AI matching and ownership verification.
          </p>
        )}
      </div>
    </div>
  );
}
