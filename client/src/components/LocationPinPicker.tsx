import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, LocateFixed, MapPin, Trash2 } from 'lucide-react';
import { KeyboardEvent, useCallback, useEffect, useId, useRef, useState } from 'react';

interface LocationPinPickerProps {
  latitude: number | null;
  longitude: number | null;
  onLocationSelect: (coords: {
    latitude: number | null;
    longitude: number | null;
    suggestedAddress?: string;
  }) => void;
}

const DEFAULT_CENTER: [number, number] = [37.7749, -122.4194];
const DEFAULT_ZOOM = 13;

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'findit-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#7c3aed,#06b6d4);border:3px solid #ffffff;box-shadow:0 4px 14px rgba(124,58,237,0.65);display:flex;align-items:center;justify-content:center;">
      <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const fallback = `Pinned Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      name?: string;
      display_name?: string;
      address?: {
        amenity?: string;
        building?: string;
        road?: string;
        neighbourhood?: string;
        suburb?: string;
        city?: string;
        town?: string;
      };
    };
    const a = data.address;
    if (a) {
      const parts = [
        data.name || a.amenity || a.building,
        a.road,
        a.neighbourhood || a.suburb || a.city || a.town,
      ].filter(Boolean);
      if (parts.length > 0) {
        return parts.slice(0, 3).join(', ');
      }
    }
    if (data.display_name) {
      return data.display_name.split(',').slice(0, 3).join(',').trim();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function LocationPinPicker({
  latitude,
  longitude,
  onLocationSelect,
}: LocationPinPickerProps) {
  const instructionsId = useId();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onLocationSelect);
  onSelectRef.current = onLocationSelect;

  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const selectCoordinates = useCallback(
    async (lat: number, lng: number, shouldReverseGeocode = true) => {
      const roundedLat = Number(lat.toFixed(6));
      const roundedLng = Number(lng.toFixed(6));
      setGeoError(null);
      setStatusAnnouncement(
        `Pin placed at latitude ${roundedLat.toFixed(5)}, longitude ${roundedLng.toFixed(5)}. Looking up address.`
      );
      onSelectRef.current({ latitude: roundedLat, longitude: roundedLng });

      if (shouldReverseGeocode) {
        const address = await reverseGeocode(roundedLat, roundedLng);
        onSelectRef.current({
          latitude: roundedLat,
          longitude: roundedLng,
          suggestedAddress: address,
        });
        setStatusAnnouncement(
          `Location updated to ${address} (${roundedLat.toFixed(5)}, ${roundedLng.toFixed(5)}).`
        );
      }
    },
    []
  );

  // Initialize Leaflet map once
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: [number, number] =
      latitude !== null && longitude !== null ? [latitude, longitude] : DEFAULT_CENTER;

    const map = L.map(el, {
      center: initialCenter,
      zoom: latitude !== null && longitude !== null ? 16 : DEFAULT_ZOOM,
      zoomControl: true,
      keyboard: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      void selectCoordinates(e.latlng.lat, e.latlng.lng, true);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [selectCoordinates]);

  // Sync marker position with props
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude !== null && longitude !== null) {
      const pos: [number, number] = [latitude, longitude];
      if (!markerRef.current) {
        markerRef.current = L.marker(pos, {
          icon: createPinIcon(),
          draggable: true,
        }).addTo(map);

        markerRef.current.on('dragend', () => {
          const next = markerRef.current?.getLatLng();
          if (next) {
            void selectCoordinates(next.lat, next.lng, true);
          }
        });
      } else {
        markerRef.current.setLatLng(pos);
      }
      map.panTo(pos, { animate: true });
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [latitude, longitude, selectCoordinates]);

  const handleUseCurrentLocation = () => {
    setGeoError(null);
    if (!('geolocation' in navigator)) {
      setGeoError('Geolocation is not supported by this browser. Click the map to drop a pin manually.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        mapRef.current?.setView([pos.coords.latitude, pos.coords.longitude], 16);
        void selectCoordinates(pos.coords.latitude, pos.coords.longitude, true);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Location permission denied. Click on the map or use keyboard controls to drop a pin.');
        } else {
          setGeoError('Unable to retrieve GPS coordinates. Please drop a pin manually on the map.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleDropAtCenter = () => {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    void selectCoordinates(center.lat, center.lng, true);
  };

  const handleClearPin = () => {
    setGeoError(null);
    onLocationSelect({ latitude: null, longitude: null });
    setStatusAnnouncement('Location pin cleared.');
  };

  const handleMapKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const map = mapRef.current;
    if (!map) return;

    const step = e.shiftKey ? 0.005 : 0.001;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleDropAtCenter();
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const baseLat = latitude ?? map.getCenter().lat;
      const baseLng = longitude ?? map.getCenter().lng;
      const nextLat =
        e.key === 'ArrowUp'
          ? Math.min(90, baseLat + step)
          : e.key === 'ArrowDown'
          ? Math.max(-90, baseLat - step)
          : baseLat;
      const nextLng =
        e.key === 'ArrowRight'
          ? Math.min(180, baseLng + step)
          : e.key === 'ArrowLeft'
          ? Math.max(-180, baseLng - step)
          : baseLng;
      void selectCoordinates(nextLat, nextLng, false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#050816]/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <MapPin className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            Interactive Map Pin (Optional)
          </span>
          <p id={instructionsId} className="mt-0.5 text-[11px] text-slate-400">
            Click anywhere on the map, drag the pin, or focus the map and press Enter / Arrow keys to set coordinates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            aria-busy={locating}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 focus:outline-none focus:ring-2 focus:ring-cyan-400 disabled:opacity-60"
          >
            <LocateFixed className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} aria-hidden="true" />
            {locating ? 'Locating...' : 'Use Current Location'}
          </button>

          <button
            type="button"
            onClick={handleDropAtCenter}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-violet-400"
          >
            <Crosshair className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
            Pin Map Center
          </button>

          {latitude !== null && longitude !== null && (
            <button
              type="button"
              onClick={handleClearPin}
              aria-label="Clear pinned map coordinates"
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/25 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20 focus:outline-none focus:ring-2 focus:ring-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      {geoError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
        >
          {geoError}
        </div>
      )}

      <div
        ref={mapContainerRef}
        tabIndex={0}
        role="application"
        aria-label="Interactive OpenStreetMap location picker"
        aria-describedby={instructionsId}
        onKeyDown={handleMapKeyDown}
        className="h-60 w-full overflow-hidden rounded-xl border border-white/15 focus:outline-none focus:ring-2 focus:ring-violet-500"
      />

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
                onLocationSelect({ latitude: null, longitude: null });
                return;
              }
              const parsed = Number(raw);
              if (!Number.isNaN(parsed) && parsed >= -90 && parsed <= 90) {
                onLocationSelect({
                  latitude: parsed,
                  longitude: longitude ?? DEFAULT_CENTER[1],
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
                onLocationSelect({ latitude: null, longitude: null });
                return;
              }
              const parsed = Number(raw);
              if (!Number.isNaN(parsed) && parsed >= -180 && parsed <= 180) {
                onLocationSelect({
                  latitude: latitude ?? DEFAULT_CENTER[0],
                  longitude: parsed,
                });
              }
            }}
            placeholder="e.g. -122.419400"
            className="w-full rounded-lg border border-white/10 bg-[#0B1023] px-3 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {statusAnnouncement}
      </p>
    </div>
  );
}
