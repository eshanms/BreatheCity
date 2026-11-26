import type { LocationInfo, NormalizedAirQualityData } from '../../types/airQuality';
import { AirQualityDataError, normalizeOpenMeteoData } from './normalizer';

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const REQUEST_TIMEOUT_MS = 12000;
const MAX_CACHE_ENTRIES = 60;

interface CacheEntry {
  data: NormalizedAirQualityData;
  expiresAt: number;
}

const responseCache = new Map<string, CacheEntry>();
const inflightRequests = new Map<string, Promise<NormalizedAirQualityData>>();

function cacheKey(lat: number, lon: number): string {
  return `${lat.toFixed(3)},${lon.toFixed(3)}`;
}

function setBoundedCacheEntry(key: string, entry: CacheEntry): void {
  const now = Date.now();
  for (const [k, existing] of responseCache.entries()) {
    if (existing.expiresAt <= now) {
      responseCache.delete(k);
    }
  }
  if (responseCache.has(key)) {
    responseCache.delete(key);
  }
  while (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey === undefined) break;
    responseCache.delete(oldestKey);
  }
  responseCache.set(key, entry);
}

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (res.status === 429) {
      throw new AirQualityDataError('Data provider rate limit reached. Please wait a moment and retry.', 'RATE_LIMITED');
    }
    if (!res.ok) {
      throw new AirQualityDataError(`Upstream provider returned status ${res.status}.`, 'UPSTREAM_ERROR');
    }
    return await res.json();
  } catch (err) {
    if (err instanceof AirQualityDataError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AirQualityDataError('Request timed out while contacting air quality servers.', 'NETWORK_ERROR');
    }
    throw new AirQualityDataError('Unable to reach environmental data service. Check your connection.', 'NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOpenMeteoAirQuality(
  location: LocationInfo,
  options: { bypassCache?: boolean } = {}
): Promise<NormalizedAirQualityData> {
  if (
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    location.latitude < -90 ||
    location.latitude > 90 ||
    location.longitude < -180 ||
    location.longitude > 180
  ) {
    throw new AirQualityDataError('Invalid geographic coordinates for air quality lookup.', 'MALFORMED_RESPONSE');
  }

  const key = cacheKey(location.latitude, location.longitude);
  const now = Date.now();

  if (!options.bypassCache) {
    const cached = responseCache.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }
  }

  const existingInflight = inflightRequests.get(key);
  if (existingInflight && !options.bypassCache) {
    return existingInflight;
  }

  const task = (async () => {
    const aqParams = new URLSearchParams({
      latitude: location.latitude.toString(),
      longitude: location.longitude.toString(),
      current: 'pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi,european_aqi',
      hourly: 'pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi,european_aqi',
      timezone: 'auto',
      past_days: '1',
      forecast_days: '3',
    });

    const wxParams = new URLSearchParams({
      latitude: location.latitude.toString(),
      longitude: location.longitude.toString(),
      current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m',
      hourly: 'temperature_2m,relative_humidity_2m,wind_speed_10m',
      timezone: 'auto',
      past_days: '1',
      forecast_days: '3',
    });

    const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?${aqParams.toString()}`;
    const wxUrl = `https://api-open-meteo.com/v1/forecast?${wxParams.toString()}`.replace('api-open-meteo.com', 'api.open-meteo.com');

    const [aqRaw, wxRaw] = await Promise.all([
      fetchJsonWithTimeout(aqUrl),
      fetchJsonWithTimeout(wxUrl).catch(() => null), // Weather failure degrades gracefully without breaking AQI
    ]);

    const normalized = normalizeOpenMeteoData(aqRaw, wxRaw, location, Date.now());
    setBoundedCacheEntry(key, {
      data: normalized,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return normalized;
  })();

  inflightRequests.set(key, task);
  try {
    return await task;
  } finally {
    inflightRequests.delete(key);
  }
}

export function clearAirQualityCache(): void {
  responseCache.clear();
}
