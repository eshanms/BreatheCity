import type { LocationInfo } from '../../types/airQuality';
import { DEFAULT_LOCATION } from './cities';

const LOCATION_STORAGE_KEY = 'breathecity_selected_location_v1';
const GEO_PERMISSION_DECLINED_KEY = 'breathecity_geo_declined_v1';

interface OpenMeteoGeoResult {
  id?: number;
  name?: string;
  latitude?: number;
  longitude?: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  timezone?: string;
}

export type GeolocationOutcome =
  | { status: 'granted'; location: LocationInfo }
  | { status: 'denied'; message: string }
  | { status: 'unavailable'; message: string };

export async function searchLocations(query: string): Promise<LocationInfo[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    name: trimmed,
    count: '8',
    language: 'en',
    format: 'json',
  });

  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`City search failed with status ${res.status}`);
  }

  const payload = (await res.json()) as { results?: OpenMeteoGeoResult[] };
  if (!payload || !Array.isArray(payload.results)) {
    return [];
  }

  const mapped: LocationInfo[] = [];
  for (const item of payload.results) {
    if (
      typeof item.name !== 'string' ||
      typeof item.latitude !== 'number' ||
      typeof item.longitude !== 'number'
    ) {
      continue;
    }
    const cc = (item.country_code || '').toUpperCase();
    mapped.push({
      id: `geo-${item.id ?? `${item.latitude.toFixed(2)}-${item.longitude.toFixed(2)}`}`,
      name: item.name,
      stateOrRegion: item.admin1,
      country: item.country || cc || 'Unknown',
      countryCode: cc,
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone || 'auto',
      isIndia: cc === 'IN',
      source: 'search',
    });
  }

  // Sort India-first when matches include Indian cities, preserving relevance order within groups
  return mapped.sort((a, b) => Number(b.isIndia) - Number(a.isIndia));
}

export function isIndianBoundingBox(lat: number, lon: number): boolean {
  return lat >= 6.4 && lat <= 37.2 && lon >= 68.1 && lon <= 97.5;
}

export function formatCoordinates(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir}`;
}

export interface GeolocationProviderLike {
  getCurrentPosition: (
    success: (pos: { coords: { latitude: number; longitude: number } }) => void,
    error: (err: { code: number; message: string }) => void,
    options?: PositionOptions
  ) => void;
}

export async function detectCurrentLocation(
  geoProvider?: GeolocationProviderLike
): Promise<GeolocationOutcome> {
  const geo =
    geoProvider ??
    (typeof navigator !== 'undefined' && navigator.geolocation ? navigator.geolocation : undefined);

  if (!geo) {
    return {
      status: 'unavailable',
      message: 'Location detection is not supported in this browser. Using selected city instead.',
    };
  }

  return new Promise((resolve) => {
    geo.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(4));
        const lon = Number(position.coords.longitude.toFixed(4));
        const inIndia = isIndianBoundingBox(lat, lon);
        clearGeolocationDeclined();
        resolve({
          status: 'granted',
          location: {
            id: `gps-${lat}-${lon}`,
            name: 'Current Coordinates',
            stateOrRegion: formatCoordinates(lat, lon),
            country: inIndia ? 'India' : 'Detected Area',
            countryCode: inIndia ? 'IN' : '',
            latitude: lat,
            longitude: lon,
            timezone: 'auto',
            isIndia: inIndia,
            source: 'gps',
          },
        });
      },
      (err) => {
        if (err.code === 1) {
          markGeolocationDeclined();
          resolve({
            status: 'denied',
            message: 'Location permission was declined. You can search or pick any city manually.',
          });
          return;
        }
        resolve({
          status: 'unavailable',
          message: 'Could not determine your GPS coordinates right now. Using your selected city.',
        });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  });
}

export function saveSelectedLocation(location: LocationInfo): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(location));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSelectedLocation(): LocationInfo {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_LOCATION;
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return DEFAULT_LOCATION;
    const parsed = JSON.parse(raw) as Partial<LocationInfo>;
    if (
      typeof parsed.name === 'string' &&
      typeof parsed.latitude === 'number' &&
      typeof parsed.longitude === 'number'
    ) {
      return {
        id: parsed.id || DEFAULT_LOCATION.id,
        name: parsed.name,
        stateOrRegion: parsed.stateOrRegion,
        country: parsed.country || 'India',
        countryCode: parsed.countryCode || (parsed.isIndia ? 'IN' : ''),
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        timezone: parsed.timezone || 'auto',
        isIndia: Boolean(parsed.isIndia),
        source: parsed.source || 'default',
      };
    }
  } catch {
    // Fall back to default
  }
  return DEFAULT_LOCATION;
}

export function markGeolocationDeclined(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(GEO_PERMISSION_DECLINED_KEY, '1');
    }
  } catch {
    // Ignore
  }
}

export function clearGeolocationDeclined(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(GEO_PERMISSION_DECLINED_KEY);
    }
  } catch {
    // Ignore
  }
}

export function hasGeolocationBeenDeclined(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(GEO_PERMISSION_DECLINED_KEY) === '1';
  } catch {
    return false;
  }
}
