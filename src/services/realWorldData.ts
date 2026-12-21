import { CAMPUS_GEO_ORIGIN, latLngToLocal } from '../utils/geoProjection';
import { REAL_OSM_POIS, type RealOsmPoi } from '../data/realOsmContext';

export interface LiveWeatherInfo {
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
  cloudCoverPct: number;
  weatherCode: number;
  weatherLabel: string;
  isDay: boolean;
  usAqi: number | null;
  pm25: number | null;
  uvIndex: number | null;
  elevationMeters: number;
  updatedAt: string;
  source: string;
}

export interface NominatimSearchResult {
  id: string;
  displayName: string;
  shortName: string;
  lat: number;
  lng: number;
}

export type TravelMode = 'driving' | 'bike' | 'foot';

export interface ThirdPartyServiceStatus {
  osmOverpass: 'baked' | 'live';
  osrmRouting: 'ready' | 'live' | 'fallback';
  openMeteo: 'loading' | 'live' | 'fallback';
  esriSatellite: 'loading' | 'live' | 'fallback';
  nominatim: 'ready' | 'live';
}

const WMO_WEATHER_VI: Record<number, string> = {
  0: 'Trời quang đãng',
  1: 'Ít mây',
  2: 'Mây rải rác',
  3: 'Nhiều mây',
  45: 'Sương mù',
  48: 'Sương mù dày',
  51: 'Mưa phùn nhẹ',
  53: 'Mưa phùn',
  55: 'Mưa phùn dày',
  61: 'Mưa nhẹ',
  63: 'Mưa vừa',
  65: 'Mưa to',
  80: 'Mưa rào nhẹ',
  81: 'Mưa rào vừa',
  82: 'Mưa rào lớn',
  95: 'Dông sét',
  96: 'Dông kèm mưa đá',
};

export function describeWmoCode(code: number): string {
  return WMO_WEATHER_VI[code] ?? 'Có mây nhẹ';
}

export function describeAqiVi(aqi: number | null): {
  label: string;
  tone: 'emerald' | 'amber' | 'orange' | 'red';
} {
  if (aqi == null) return { label: '—', tone: 'emerald' };
  if (aqi <= 50) return { label: 'Tốt', tone: 'emerald' };
  if (aqi <= 100) return { label: 'Trung bình', tone: 'amber' };
  if (aqi <= 150) return { label: 'Kém', tone: 'orange' };
  return { label: 'Xấu', tone: 'red' };
}

/**
 * Fetch live weather and real DEM elevation at Bệnh viện Đa khoa Hòa Bình
 * directly from Open-Meteo Forecast (returns temperature, humidity, wind, cloud cover,
 * weather code, and elevation in a single fast ~200ms request, zero API key).
 */
export async function fetchLiveHoaBinhEnvironment(): Promise<LiveWeatherInfo | null> {
  const { lat, lng } = CAMPUS_GEO_ORIGIN;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,cloud_cover,is_day&timezone=Asia%2FBangkok`,
      { signal: controller.signal },
    );
    if (!res.ok) return null;
    const wData = await res.json();
    const cur = wData?.current;
    if (!cur) return null;

    const elevationMeters =
      typeof wData?.elevation === 'number' ? Math.round(wData.elevation) : 28;
    const code = Number(cur.weather_code ?? 0);

    return {
      temperatureC: Number(Number(cur.temperature_2m ?? 22).toFixed(1)),
      humidityPct: Math.round(Number(cur.relative_humidity_2m ?? 70)),
      windKmh: Number(Number(cur.wind_speed_10m ?? 6).toFixed(1)),
      cloudCoverPct: Math.round(Number(cur.cloud_cover ?? 20)),
      weatherCode: code,
      weatherLabel: describeWmoCode(code),
      isDay: cur.is_day === 1,
      usAqi: null,
      pm25: null,
      uvIndex: null,
      elevationMeters,
      updatedAt: String(cur.time ?? ''),
      source: 'Open-Meteo Live (GMT+7)',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Independently fetch live US AQI, PM2.5, and UV index from Open-Meteo Air Quality
 * so slower air-quality responses never block instant weather rendering.
 */
export async function fetchLiveHoaBinhAqi(): Promise<{
  usAqi: number | null;
  pm25: number | null;
  uvIndex: number | null;
} | null> {
  const { lat, lng } = CAMPUS_GEO_ORIGIN;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    const res = await fetch(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=us_aqi,pm2_5,uv_index&timezone=Asia%2FBangkok`,
      { signal: controller.signal },
    );
    if (!res.ok) return null;
    const aData = await res.json();
    return {
      usAqi: typeof aData?.current?.us_aqi === 'number' ? Math.round(aData.current.us_aqi) : null,
      pm25: typeof aData?.current?.pm2_5 === 'number' ? Number(aData.current.pm2_5.toFixed(1)) : null,
      uvIndex: typeof aData?.current?.uv_index === 'number' ? Number(aData.current.uv_index.toFixed(1)) : null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Free OpenStreetMap Nominatim address search biased around TP. Hòa Bình / Phú Thọ.
 */
export async function searchRealAddressHoaBinh(
  query: string,
): Promise<NominatimSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const viewbox = '105.28,20.89,105.43,20.76';
    const q = /hòa bình|hoa binh|phú thọ|phu tho/i.test(trimmed)
      ? trimmed
      : `${trimmed}, Hòa Bình, Việt Nam`;
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&accept-language=vi&viewbox=${viewbox}&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const items = await res.json();
    if (!Array.isArray(items)) return [];
    return items.map((item: { place_id: number; display_name: string; name?: string; lat: string; lon: string }) => {
      const parts = String(item.display_name || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const shortName = item.name || parts.slice(0, 2).join(', ') || trimmed;
      return {
        id: String(item.place_id),
        displayName: parts.slice(0, 4).join(', '),
        shortName,
        lat: Number(item.lat),
        lng: Number(item.lon),
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reverse geocode any map click into a real Vietnamese street address via Nominatim.
 */
export async function reverseGeocodeRealAddress(
  lat: number,
  lng: number,
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&zoom=18&accept-language=vi&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address;
    if (!addr) return null;
    const road = addr.road || addr.pedestrian || addr.residential || addr.amenity || addr.building;
    const suburb = addr.suburb || addr.quarter || addr.village || addr.city_district;
    const label = [road, suburb].filter(Boolean).join(', ');
    return label || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Live Overpass API sync for nearby real-world amenities (pharmacies, hospitals, fuel, restaurants, banks)
 * around Bệnh viện Đa khoa Hòa Bình, merged with our baked OSM dataset so it never returns empty.
 */
export async function fetchLiveOsmNearbyPois(): Promise<{
  pois: RealOsmPoi[];
  live: boolean;
}> {
  const { lat, lng } = CAMPUS_GEO_ORIGIN;
  const query = `[out:json][timeout:12];
(
  node["amenity"~"pharmacy|bank|atm|fuel|parking|restaurant|cafe|clinic|hospital|bus_station"](around:1200,${lat},${lng});
  way["amenity"~"hospital|school|college|parking|marketplace"](around:900,${lat},${lng});
  node["tourism"~"hotel|guest_house|motel"](around:1000,${lat},${lng});
);
out center tags;`;

  const mirrors = ['https://overpass.openstreetmap.fr/api/interpreter'];

  for (const url of mirrors) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const text = await res.text();
      if (text.trim().startsWith('<')) continue;
      const json = JSON.parse(text);
      const elements = Array.isArray(json?.elements) ? json.elements : [];

      const byKey = new Map<string, RealOsmPoi>();
      for (const baked of REAL_OSM_POIS) {
        byKey.set(baked.id, baked);
      }

      for (const el of elements) {
        if (!el?.tags?.name || el.id === 988243339) continue;
        const pLat = el.lat ?? el.center?.lat;
        const pLng = el.lon ?? el.center?.lon;
        if (typeof pLat !== 'number' || typeof pLng !== 'number') continue;
        const amen = el.tags.amenity || el.tags.tourism || '';
        const category: RealOsmPoi['category'] =
          amen === 'pharmacy'
            ? 'pharmacy'
            : amen === 'hospital' || amen === 'clinic'
              ? 'medical'
              : amen === 'college' || amen === 'school'
                ? 'education'
                : amen === 'fuel'
                  ? 'fuel'
                  : amen === 'bus_station' || amen === 'parking'
                    ? 'transport'
                    : 'service';
        const id = `osm_${el.id}`;
        byKey.set(id, {
          id,
          name: el.tags.name,
          lat: pLat,
          lng: pLng,
          category,
          subtitle: el.tags['addr:street']
            ? `Đường ${el.tags['addr:street']} · OpenStreetMap trực tiếp`
            : 'Tiện ích thực tế quanh viện · OpenStreetMap',
        });
      }

      return { pois: Array.from(byKey.values()), live: true };
    } catch {
      // Try next mirror
    } finally {
      clearTimeout(timer);
    }
  }

  return { pois: REAL_OSM_POIS, live: false };
}

/**
 * Helper: convert a WGS84 bounding tile into local 3D plane pixel positions for Esri World Imagery draping.
 */
export function getLocalCoordsForTileCorners(
  tx: number,
  ty: number,
  zoom: number,
): {
  nw: { x: number; z: number };
  ne: { x: number; z: number };
  se: { x: number; z: number };
  sw: { x: number; z: number };
} {
  const n = 2 ** zoom;
  const toLatLng = (x: number, y: number) => {
    const lng = (x / n) * 360 - 180;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
    return { lat, lng };
  };
  const nwLL = toLatLng(tx, ty);
  const neLL = toLatLng(tx + 1, ty);
  const seLL = toLatLng(tx + 1, ty + 1);
  const swLL = toLatLng(tx, ty + 1);
  return {
    nw: latLngToLocal(nwLL.lat, nwLL.lng),
    ne: latLngToLocal(neLL.lat, neLL.lng),
    se: latLngToLocal(seLL.lat, seLL.lng),
    sw: latLngToLocal(swLL.lat, swLL.lng),
  };
}
