import type { AqiIndexValue, LocationInfo, NormalizedAirQualityData } from '../../types/airQuality';
import { getUsAqiCategory } from '../../services/air-quality/aqiCalculator';

export interface CityReading {
  location: LocationInfo;
  data: NormalizedAirQualityData | null;
  error?: string;
}

/**
 * Unified 6-tier US EPA AQI legend matching `getUsAqiCategory` and 3D globe markers 1:1.
 * Every category in the scale has its own distinct, non-reused color.
 */
export const EXPLORE_GLOBE_LEGEND: ReadonlyArray<{ label: string; range: string; color: string }> = [
  { label: 'Good', range: '0–50', color: '#059669' },
  { label: 'Moderate', range: '51–100', color: '#D97706' },
  { label: 'Sensitive Groups', range: '101–150', color: '#EA580C' },
  { label: 'Unhealthy', range: '151–200', color: '#E11D48' },
  { label: 'Very Unhealthy', range: '201–300', color: '#B91C1C' },
  { label: 'Hazardous', range: '301+', color: '#991B1B' },
];

export interface ExploreMarkerMeta {
  value: number | null;
  standardLabel: string;
  categoryLabel: string;
  accentHex: string;
  tooltipText: string;
}

/**
 * Resolves marker color and tooltip text strictly on the common US EPA AQI scale so
 * all plotted cities and the globe legend share one consistent standard.
 */
export function getExploreGlobeMarkerMeta(data: NormalizedAirQualityData | null): ExploreMarkerMeta {
  const usIndex = data?.availableIndices.US_AQI;
  const val = usIndex?.value ?? null;
  if (val === null) {
    return {
      value: null,
      standardLabel: 'US AQI',
      categoryLabel: 'Unavailable',
      accentHex: '#68748A',
      tooltipText: 'US AQI unavailable',
    };
  }
  const cat = usIndex?.category ?? getUsAqiCategory(val);
  const rounded = Math.round(val);
  return {
    value: rounded,
    standardLabel: 'US AQI',
    categoryLabel: cat?.label ?? 'Unavailable',
    accentHex: cat?.accentHex ?? '#68748A',
    tooltipText: `US AQI ${rounded} · ${cat?.label ?? 'Unavailable'}`,
  };
}

/**
 * Selects a common comparison standard (preferring US_AQI when available across cities)
 * and preserves the true standard label if US_AQI is absent.
 */
export function getComparableExploreAqi(data: NormalizedAirQualityData | null): AqiIndexValue | null {
  if (!data) return null;
  if (data.availableIndices.US_AQI?.value !== null && data.availableIndices.US_AQI?.value !== undefined) {
    return data.availableIndices.US_AQI;
  }
  return data.primaryAqi;
}

/**
 * Summarizes a direct 2-city comparison only when both share the same AQI standard;
 * otherwise labels each city's distinct standard explicitly instead of comparing incompatible numbers.
 */
export function buildCityComparisonSummary(first: CityReading, second: CityReading): string | null {
  const idx1 = getComparableExploreAqi(first.data);
  const idx2 = getComparableExploreAqi(second.data);
  if (!idx1 || !idx2 || idx1.value === null || idx2.value === null) return null;

  if (idx1.standard !== idx2.standard) {
    const label1 = idx1.standard === 'IN_NAQI' ? 'IN NAQI' : idx1.standard === 'EU_EAQI' ? 'EU AQI' : 'US AQI';
    const label2 = idx2.standard === 'IN_NAQI' ? 'IN NAQI' : idx2.standard === 'EU_EAQI' ? 'EU AQI' : 'US AQI';
    return `${first.location.name} (${label1} ${Math.round(idx1.value)}) vs ${second.location.name} (${label2} ${Math.round(idx2.value)}) — distinct AQI standards`;
  }

  const stdLabel = idx1.standard === 'IN_NAQI' ? 'IN NAQI' : idx1.standard === 'EU_EAQI' ? 'EU AQI' : 'US AQI';
  const pm1 = first.data?.pollutants.pm2_5.value ?? null;
  const pm2 = second.data?.pollutants.pm2_5.value ?? null;
  const diff = Math.round(Math.abs(idx1.value - idx2.value));
  if (diff === 0) {
    return `${first.location.name} and ${second.location.name} share nearly identical ${stdLabel} (${Math.round(idx1.value)}).`;
  }
  const cleaner = idx1.value < idx2.value ? first.location.name : second.location.name;
  const higher = idx1.value < idx2.value ? second.location.name : first.location.name;
  const pmText =
    pm1 !== null && pm2 !== null
      ? ` · PM2.5 gap ${Math.abs(pm1 - pm2).toFixed(1)} µg/m³`
      : '';
  return `${cleaner} is ${diff} ${stdLabel} points cleaner than ${higher}${pmText}`;
}

/**
 * Inserts or updates a city reading deduplicated by `location.id`.
 * Prevents rapid duplicate clicks or concurrent fetches from creating duplicate city cards.
 */
export function upsertCityReading(
  prev: CityReading[],
  incoming: CityReading
): CityReading[] {
  const existingIndex = prev.findIndex((item) => item.location.id === incoming.location.id);
  if (existingIndex === -1) {
    return [incoming, ...prev];
  }
  const next = prev.slice();
  next[existingIndex] = incoming;
  return next;
}

/**
 * Checks whether a city has loaded telemetry and is eligible for comparison.
 */
export function canCompareCity(readings: CityReading[], cityId: string): boolean {
  const match = readings.find((r) => r.location.id === cityId);
  return Boolean(match && match.data !== null);
}

/**
 * Toggles a city in the 2-slot comparison list, rejecting cities whose readings failed to load.
 */
export function toggleCompareSelection(
  prev: string[],
  cityId: string,
  readings: CityReading[]
): string[] {
  if (prev.includes(cityId)) {
    return prev.filter((item) => item !== cityId);
  }
  if (!canCompareCity(readings, cityId)) {
    return prev;
  }
  if (prev.length >= 2) {
    return [prev[1], cityId];
  }
  return [...prev, cityId];
}
