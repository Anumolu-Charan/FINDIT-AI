import L from 'leaflet';

export const DEFAULT_MAP_CENTER: [number, number] = [37.7749, -122.4194];
export const DEFAULT_MAP_ZOOM = 13;

export function createMapPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'findit-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#7c3aed,#06b6d4);border:3px solid #ffffff;box-shadow:0 4px 14px rgba(124,58,237,0.65);display:flex;align-items:center;justify-content:center;">
      <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

interface NominatimResponse {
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
}

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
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

    const data = (await res.json()) as NominatimResponse;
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
