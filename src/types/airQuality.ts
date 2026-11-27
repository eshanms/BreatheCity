export type AqiStandard = 'IN_NAQI' | 'US_AQI' | 'EU_EAQI';

export type DataOriginType = 'measured' | 'modeled' | 'forecast';

export type FreshnessStatus = 'fresh' | 'aging' | 'stale' | 'unknown';

export type PollutantId = 'pm2_5' | 'pm10' | 'no2' | 'o3' | 'co' | 'so2' | 'nh3';

export interface PollutantReading {
  id: PollutantId;
  label: string;
  formula: string;
  value: number | null; // null explicitly means unavailable, distinct from 0
  unit: 'µg/m³' | 'mg/m³';
  averagingPeriod: string;
  subIndexNAQI: number | null;
  statusNote: string;
}

export interface AqiCategoryMeta {
  standard: AqiStandard;
  label: string;
  rangeLabel: string;
  summary: string;
  severityLevel: 1 | 2 | 3 | 4 | 5 | 6;
  textColorClass: string;
  bgTintClass: string;
  borderTintClass: string;
  accentHex: string;
}

export interface AqiIndexValue {
  standard: AqiStandard;
  standardName: string;
  value: number | null;
  category: AqiCategoryMeta | null;
  dataType: DataOriginType;
  isOfficialStationCalculation: boolean;
  note: string;
  dominantPollutant?: PollutantId | null;
  dominantPollutantLabel?: string | null;
  subIndices?: Partial<Record<PollutantId, number>>;
}

export interface WeatherConditions {
  temperatureC: number | null;
  humidityPercent: number | null;
  windSpeedKmh: number | null;
  windDirectionDeg: number | null;
  windCompass: string | null;
  timestamp: string | null;
}

export interface HourlyAirQualityPoint {
  time: string; // ISO string in location timezone
  hourLabel: string;
  dateLabel: string;
  isFuture: boolean;
  usAqi: number | null;
  europeanAqi: number | null;
  pm2_5: number | null;
  pm10: number | null;
  no2: number | null;
  o3: number | null;
  co: number | null;
  so2: number | null;
  temperatureC: number | null;
  humidityPercent: number | null;
  windSpeedKmh: number | null;
}

export interface LocationInfo {
  id: string;
  name: string;
  stateOrRegion?: string;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  timezone: string;
  isIndia: boolean;
  source: 'gps' | 'search' | 'preset' | 'default';
}

export interface DataProvenance {
  providerName: string;
  dataType: DataOriginType;
  stationName: string | null;
  timestampIso: string | null;
  fetchedAtIso: string;
  ageMinutes: number | null;
  freshness: FreshnessStatus;
  isCached?: boolean;
  explanation: string;
}

export interface TrendSummary {
  direction: 'improving' | 'worsening' | 'steady' | 'insufficient';
  deltaNext6h: number | null;
  peakUpcomingAqi: number | null;
  peakUpcomingTime: string | null;
  bestUpcomingAqi: number | null;
  bestUpcomingTime: string | null;
  summaryText: string;
}

export interface NormalizedAirQualityData {
  location: LocationInfo;
  provenance: DataProvenance;
  primaryAqi: AqiIndexValue;
  availableIndices: Record<AqiStandard, AqiIndexValue>;
  dominantPollutant: PollutantId | null;
  dominantPollutantLabel: string | null;
  pollutants: Record<PollutantId, PollutantReading>;
  weather: WeatherConditions;
  hourly: HourlyAirQualityPoint[];
  trend: TrendSummary;
  pm25Rolling24hAvg: number | null;
  pm10Rolling24hAvg: number | null;
}
