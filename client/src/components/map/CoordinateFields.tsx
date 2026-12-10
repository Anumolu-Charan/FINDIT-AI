import { DEFAULT_MAP_CENTER } from '../../lib/geocoding';

interface CoordinateFieldsProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (coords: { latitude: number | null; longitude: number | null }) => void;
}

export function CoordinateFields({ latitude, longitude, onChange }: CoordinateFieldsProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor="pin-latitude" className="mb-1 block text-[11px] font-medium text-slate-400">
          Latitude
        </label>
        <input
          id="pin-latitude"
          type="number"
          step="0.000001"
          min={-90}
          max={90}
          value={latitude ?? ''}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '') {
              onChange({ latitude: null, longitude: null });
              return;
            }
            const parsed = Number(raw);
            if (!Number.isNaN(parsed) && parsed >= -90 && parsed <= 90) {
              onChange({
                latitude: parsed,
                longitude: longitude ?? DEFAULT_MAP_CENTER[1],
              });
            }
          }}
          placeholder="e.g. 37.774900"
          className="w-full rounded-lg border border-white/10 bg-[#0B1023] px-3 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
        />
      </div>
      <div>
        <label htmlFor="pin-longitude" className="mb-1 block text-[11px] font-medium text-slate-400">
          Longitude
        </label>
        <input
          id="pin-longitude"
          type="number"
          step="0.000001"
          min={-180}
          max={180}
          value={longitude ?? ''}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '') {
              onChange({ latitude: null, longitude: null });
              return;
            }
            const parsed = Number(raw);
            if (!Number.isNaN(parsed) && parsed >= -180 && parsed <= 180) {
              onChange({
                latitude: latitude ?? DEFAULT_MAP_CENTER[0],
                longitude: parsed,
              });
            }
          }}
          placeholder="e.g. -122.419400"
          className="w-full rounded-lg border border-white/10 bg-[#0B1023] px-3 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
        />
      </div>
    </div>
  );
}
