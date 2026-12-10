import { Calendar, MapPin, Package, Sparkles } from 'lucide-react';
import { ItemRecord } from '../types';
import { StatusBadge, TypeBadge } from './StatusBadge';

interface ItemCardProps {
  item: ItemRecord;
  onSelect?: (item: ItemRecord) => void;
}

export function ItemCard({ item, onSelect }: ItemCardProps) {
  return (
    <div
      onClick={() => onSelect?.(item)}
      className={`glass-card group flex flex-col overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-500/40 hover:shadow-glow ${
        onSelect ? 'cursor-pointer' : ''
      }`}
    >
      <div className="relative h-48 w-full overflow-hidden bg-navy-900">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.item_name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-500">
            <Package className="h-10 w-10" />
            <span className="text-xs">No photo uploaded</span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex items-center gap-2">
          <TypeBadge type={item.type} />
          <StatusBadge status={item.status} />
        </div>
        <div className="absolute bottom-2.5 right-2.5 rounded-lg bg-[#050816]/80 px-2.5 py-1 text-[11px] font-mono font-medium text-slate-300 backdrop-blur">
          {item.tracking_code}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-cyan-300/90">{item.category}</p>
            <h3 className="mt-0.5 line-clamp-1 text-base font-semibold text-white">{item.item_name}</h3>
          </div>
          {item.ai_analysis && (
            <span
              title="Analyzed by FindIt Item Detective AI"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-300"
            >
              <Sparkles className="h-3 w-3" />
              AI
            </span>
          )}
        </div>

        <p className="mt-2 line-clamp-2 text-sm text-slate-400">{item.description}</p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-slate-300">
            Color: {item.color}
          </span>
          {item.brand && (
            <span className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-slate-300">
              {item.brand}
            </span>
          )}
        </div>

        <div className="mt-auto pt-4 border-t border-white/5 flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1 truncate max-w-[60%]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-violet-400" />
            <span className="truncate">{item.location}</span>
          </span>
          <span className="inline-flex items-center gap-1 shrink-0">
            <Calendar className="h-3.5 w-3.5 text-cyan-400" />
            {item.event_date}
          </span>
        </div>
      </div>
    </div>
  );
}
