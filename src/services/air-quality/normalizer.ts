import type {
  AqiIndexValue,
  AqiStandard,
  FreshnessStatus,
  HourlyAirQualityPoint,
  LocationInfo,
  NormalizedAirQualityData,
  PollutantId,
  PollutantReading,
  TrendSummary,
  WeatherConditions,
} from '../../types/airQuality';
import {
  calculateIndianNAQI,
  computeCpcbSubIndex,
  describePollutantLevel,
  getEuEaqiCategory,
  getIndianNaqiCategory,
  getUsAqiCategory,
} from './aqiCalculator';

export class AirQualityDataError extends Error {
  readonly code: 'MALFORMED_RESPONSE' | 'NETWORK_ERROR' | 'RATE_LIMITED' | 'UPSTREAM_ERROR';
  constructor(
    message: string,
    code: 'MALFORMED_RESPONSE' | 'NETWORK_ERROR' | 'RATE_LIMITED' | 'UPSTREAM_ERROR'
  ) {
    super(message);
    this.name = 'AirQualityDataError';
    this.code = code;
  }
}

export interface OpenMeteoAirQualityRaw {
  latitude?: number;
  longitude?: number;
  timezone?: string;
  utc_offset_seconds?: number;
  current?: {
    time?: string;
    pm10?: number | null;
    pm2_5?: number | null;
    carbon_monoxide?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    ozone?: number | null;
    us_aqi?: number | null;
    us_aqi_pm2_5?: number | null;
    us_aqi_pm10?: number | null;
    us_aqi_nitrogen_dioxide?: number | null;
    us_aqi_ozone?: number | null;
    us_aqi_sulphur_dioxide?: number | null;
    us_aqi_carbon_monoxide?: number | null;
    european_aqi?: number | null;
    european_aqi_pm2_5?: number | null;
    european_aqi_pm10?: number | null;
    european_aqi_nitrogen_dioxide?: number | null;
    european_aqi_ozone?: number | null;
    european_aqi_sulphur_dioxide?: number | null;
  };
  hourly?: {
    time?: string[];
    pm10?: Array<number | null>;
    pm2_5?: Array<number | null>;
    carbon_monoxide?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
    sulphur_dioxide?: Array<number | null>;
    ozone?: Array<number | null>;
    us_aqi?: Array<number | null>;
    us_aqi_pm2_5?: Array<number | null>;
    us_aqi_pm10?: Array<number | null>;
    us_aqi_nitrogen_dioxide?: Array<number | null>;
    us_aqi_ozone?: Array<number | null>;
    us_aqi_sulphur_dioxide?: Array<number | null>;
    us_aqi_carbon_monoxide?: Array<number | null>;
    european_aqi?: Array<number | null>;
    european_aqi_pm2_5?: Array<number | null>;
    european_aqi_pm10?: Array<number | null>;
    european_aqi_nitrogen_dioxide?: Array<number | null>;
    european_aqi_ozone?: Array<number | null>;
    european_aqi_sulphur_dioxide?: Array<number | null>;
  };
}

export interface OpenMeteoWeatherRaw {
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
    wind_direction_10m?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
  };
}

function finiteOrNull(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  return null;
}

export function degreesToCompass(deg: number | null): string | null {
  if (deg === null || !Number.isFinite(deg)) return null;
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const normalized = ((deg % 360) + 360) % 360;
  return dirs[Math.round(normalized / 22.5) % 16];
}

/**
 * Classifies reading age against referenceNowMs into 'fresh' (<=90m), 'aging' (<=240m),
 * 'stale' (>240m), or 'unknown'. Clamps negative skew to 0 so slightly ahead timestamps stay fresh.
 */
export function evaluateFreshness(
  timestampIso: string | null,
  referenceNowMs: number = Date.now()
): { ageMinutes: number | null; freshness: FreshnessStatus } {
  if (!timestampIso) {
    return { ageMinutes: null, freshness: 'unknown' };
  }
  const parsedMs = Date.parse(timestampIso);
  if (!Number.isFinite(parsedMs)) {
    return { ageMinutes: null, freshness: 'unknown' };
  }
  const ageMinutes = Math.max(0, Math.round((referenceNowMs - parsedMs) / 60000));
  if (ageMinutes <= 90) {
    return { ageMinutes, freshness: 'fresh' };
  }
  if (ageMinutes <= 240) {
    return { ageMinutes, freshness: 'aging' };
  }
  return { ageMinutes, freshness: 'stale' };
}

/**
 * Parses Open-Meteo local timestamp (e.g. "2026-11-25T14:00") using the API's utc_offset_seconds
 * so freshness calculation is accurate across timezones.
 */
function toUtcIsoFromLocal(localIso: string | undefined, utcOffsetSeconds: number | undefined): string | null {
  if (!localIso || typeof localIso !== 'string') return null;
  // Already has Z or offset
  if (/[zZ]|[+-]\d{2}:\d{2}$/.test(localIso)) {
    const ms = Date.parse(localIso);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(localIso);
  if (!match) return null;
  const [, y, m, d, hh, mm] = match;
  const utcMs =
    Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm)) -
    (typeof utcOffsetSeconds === 'number' ? utcOffsetSeconds * 1000 : 0);
  return new Date(utcMs).toISOString();
}

function formatHourLabel(localIso: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(localIso);
  if (!match) return localIso;
  const h = Number(match[1]);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${suffix}`;
}

function formatDateLabel(localIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(localIso);
  if (!match) return '';
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/**
 * Formats an ISO timestamp in the city's IANA timezone (e.g. "Asia/Kolkata") rather than the
 * browser's local timezone. Safely falls back if timezone is absent, "auto", or invalid.
 */
export function formatCityLocalTime(
  timestampIso: string | null,
  timezone?: string | null
): string {
  if (!timestampIso) return 'Unavailable';
  const dt = new Date(timestampIso);
  if (!Number.isFinite(dt.getTime())) return 'Unavailable';

  const cleanTz =
    typeof timezone === 'string' &&
    timezone.trim().length > 0 &&
    timezone.trim().toLowerCase() !== 'auto'
      ? timezone.trim()
      : undefined;

  if (cleanTz) {
    try {
      return new Intl.DateTimeFormat('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: cleanTz,
      }).format(dt);
    } catch {
      // Fall back if upstream returns a non-IANA timezone label
    }
  }

  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
}

function averageValid(values: Array<number | null>): number | null {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / valid.length) * 10) / 10;
}

const POLLUTANT_IDS: readonly PollutantId[] = [
  'pm2_5',
  'pm10',
  'no2',
  'o3',
  'so2',
  'co',
  'nh3',
];

const POLLUTANT_META: Record<PollutantId, { label: string; formula: string; unit: 'µg/m³' | 'mg/m³'; period: string }> = {
  pm2_5: { label: 'Fine Particulate Matter', formula: 'PM2.5', unit: 'µg/m³', period: 'Modeled 1-hour' },
  pm10: { label: 'Coarse Particulate Matter', formula: 'PM10', unit: 'µg/m³', period: 'Modeled 1-hour' },
  no2: { label: 'Nitrogen Dioxide', formula: 'NO2', unit: 'µg/m³', period: 'Modeled 1-hour' },
  o3: { label: 'Ground-Level Ozone', formula: 'O3', unit: 'µg/m³', period: 'Modeled 1-hour' },
  co: { label: 'Carbon Monoxide', formula: 'CO', unit: 'mg/m³', period: 'Modeled 1-hour' },
  so2: { label: 'Sulphur Dioxide', formula: 'SO2', unit: 'µg/m³', period: 'Modeled 1-hour' },
  nh3: { label: 'Ammonia', formula: 'NH3', unit: 'µg/m³', period: 'Station-only' },
};

type SubIndexFieldKey =
  & keyof NonNullable<OpenMeteoAirQualityRaw['current']>
  & keyof NonNullable<OpenMeteoAirQualityRaw['hourly']>;

const US_SUBINDEX_FIELDS: Partial<Record<PollutantId, SubIndexFieldKey>> = {
  pm2_5: 'us_aqi_pm2_5',
  pm10: 'us_aqi_pm10',
  no2: 'us_aqi_nitrogen_dioxide',
  o3: 'us_aqi_ozone',
  so2: 'us_aqi_sulphur_dioxide',
  co: 'us_aqi_carbon_monoxide',
};

const EU_SUBINDEX_FIELDS: Partial<Record<PollutantId, SubIndexFieldKey>> = {
  pm2_5: 'european_aqi_pm2_5',
  pm10: 'european_aqi_pm10',
  no2: 'european_aqi_nitrogen_dioxide',
  o3: 'european_aqi_ozone',
  so2: 'european_aqi_sulphur_dioxide',
};

interface WeatherHourlySlot {
  temp: number | null;
  hum: number | null;
  wind: number | null;
}

/**
 * Open-Meteo reports carbon_monoxide in µg/m³; CPCB/display standards use mg/m³ (1 mg/m³ = 1000 µg/m³).
 */
function convertCoUgToMg(rawCoUg: unknown): number | null {
  const coUg = finiteOrNull(rawCoUg);
  return coUg !== null ? Math.round((coUg / 1000) * 100) / 100 : null;
}

/**
 * Extracts upstream Open-Meteo per-pollutant sub-indices and dominant contributor for US/EU AQI.
 * Returns empty attribution whenever overallAqi is null so a dominant pollutant is never inferred
 * without a valid parent index, falling back from current to matching hourly slots when needed.
 */
function extractOpenMeteoSubIndices(
  aq: OpenMeteoAirQualityRaw,
  fieldMap: Partial<Record<PollutantId, SubIndexFieldKey>>,
  overallAqi: number | null
): {
  dominantPollutant: PollutantId | null;
  dominantPollutantLabel: string | null;
  subIndices: Partial<Record<PollutantId, number>>;
} {
  if (overallAqi === null) {
    return { dominantPollutant: null, dominantPollutantLabel: null, subIndices: {} };
  }

  const hourlyTime = aq.hourly?.time;
  const times = Array.isArray(hourlyTime) ? hourlyTime : [];
  const currentIdx =
    aq.current?.time && times.length > 0 ? times.indexOf(aq.current.time) : -1;

  const subIndices: Partial<Record<PollutantId, number>> = {};
  let maxSub = -1;
  let dominant: PollutantId | null = null;

  for (const id of POLLUTANT_IDS) {
    const field = fieldMap[id];
    if (!field) continue;
    const fromCurrent = finiteOrNull(aq.current?.[field]);
    const hourlySeries = aq.hourly?.[field];
    const fromHourly =
      currentIdx >= 0 && Array.isArray(hourlySeries)
        ? finiteOrNull(hourlySeries[currentIdx])
        : null;
    const val = fromCurrent ?? fromHourly;
    if (val !== null && val >= 0) {
      subIndices[id] = val;
      if (val > maxSub) {
        maxSub = val;
        dominant = id;
      }
    }
  }

  return {
    dominantPollutant: dominant,
    dominantPollutantLabel: dominant ? POLLUTANT_META[dominant].formula : null,
    subIndices,
  };
}

function parseCurrentPollutants(
  current: OpenMeteoAirQualityRaw['current']
): Record<PollutantId, number | null> {
  return {
    pm2_5: finiteOrNull(current?.pm2_5),
    pm10: finiteOrNull(current?.pm10),
    no2: finiteOrNull(current?.nitrogen_dioxide),
    o3: finiteOrNull(current?.ozone),
    co: convertCoUgToMg(current?.carbon_monoxide),
    so2: finiteOrNull(current?.sulphur_dioxide),
    nh3: null, // Not provided by Open-Meteo global air quality model
  };
}

function normalizeWeatherContext(weatherRaw: unknown | null): {
  weather: WeatherConditions;
  hourlyMap: Map<string, WeatherHourlySlot>;
} {
  const wx =
    weatherRaw && typeof weatherRaw === 'object'
      ? (weatherRaw as OpenMeteoWeatherRaw)
      : null;

  const windDeg = finiteOrNull(wx?.current?.wind_direction_10m);
  const weather: WeatherConditions = {
    temperatureC: finiteOrNull(wx?.current?.temperature_2m),
    humidityPercent: finiteOrNull(wx?.current?.relative_humidity_2m),
    windSpeedKmh: finiteOrNull(wx?.current?.wind_speed_10m),
    windDirectionDeg: windDeg,
    windCompass: degreesToCompass(windDeg),
    timestamp: wx?.current?.time ?? null,
  };

  const hourlyMap = new Map<string, WeatherHourlySlot>();
  const wxTimes = wx?.hourly?.time;
  if (Array.isArray(wxTimes)) {
    for (let i = 0; i < wxTimes.length; i++) {
      hourlyMap.set(wxTimes[i], {
        temp: finiteOrNull(wx?.hourly?.temperature_2m?.[i]),
        hum: finiteOrNull(wx?.hourly?.relative_humidity_2m?.[i]),
        wind: finiteOrNull(wx?.hourly?.wind_speed_10m?.[i]),
      });
    }
  }

  return { weather, hourlyMap };
}

function normalizeHourlyPoints(
  aq: OpenMeteoAirQualityRaw,
  wxHourlyMap: Map<string, WeatherHourlySlot>,
  nowMs: number
): HourlyAirQualityPoint[] {
  const hourly: HourlyAirQualityPoint[] = [];
  const hourlyTime = aq.hourly?.time;
  const times = Array.isArray(hourlyTime) ? hourlyTime : [];

  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    if (typeof t !== 'string') continue;
    const utcIso = toUtcIsoFromLocal(t, aq.utc_offset_seconds);
    const pointMs = utcIso ? Date.parse(utcIso) : NaN;
    const isFuture = Number.isFinite(pointMs) ? pointMs >= nowMs - 30 * 60 * 1000 : false;
    const wxPoint = wxHourlyMap.get(t);

    hourly.push({
      time: t,
      hourLabel: formatHourLabel(t),
      dateLabel: formatDateLabel(t),
      isFuture,
      usAqi: finiteOrNull(aq.hourly?.us_aqi?.[i]),
      europeanAqi: finiteOrNull(aq.hourly?.european_aqi?.[i]),
      pm2_5: finiteOrNull(aq.hourly?.pm2_5?.[i]),
      pm10: finiteOrNull(aq.hourly?.pm10?.[i]),
      no2: finiteOrNull(aq.hourly?.nitrogen_dioxide?.[i]),
      o3: finiteOrNull(aq.hourly?.ozone?.[i]),
      co: convertCoUgToMg(aq.hourly?.carbon_monoxide?.[i]),
      so2: finiteOrNull(aq.hourly?.sulphur_dioxide?.[i]),
      temperatureC: wxPoint?.temp ?? null,
      humidityPercent: wxPoint?.hum ?? null,
      windSpeedKmh: wxPoint?.wind ?? null,
    });
  }

  return hourly;
}

function buildNormalizedIndices(
  aq: OpenMeteoAirQualityRaw,
  hourly: HourlyAirQualityPoint[],
  isIndia: boolean
): {
  primaryAqi: AqiIndexValue;
  availableIndices: NormalizedAirQualityData['availableIndices'];
  pm25Rolling24hAvg: number | null;
  pm10Rolling24hAvg: number | null;
  usAqiVal: number | null;
} {
  // Compute trailing 24-hour & 8-hour modeled averages if past_days=1 history is included
  const pastPoints = hourly.filter((p) => !p.isFuture);
  const trailing24 = pastPoints.slice(-24);
  const trailing8 = pastPoints.slice(-8);

  const pm25Rolling24hAvg =
    trailing24.length >= 18 ? averageValid(trailing24.map((p) => p.pm2_5)) : null;
  const pm10Rolling24hAvg =
    trailing24.length >= 18 ? averageValid(trailing24.map((p) => p.pm10)) : null;

  const hasEnoughRollingHistory = trailing24.length >= 18 && trailing8.length >= 6;
  const naqiCalc = calculateIndianNAQI({
    hasValidAveragingPeriods: hasEnoughRollingHistory,
    isMeasuredStationData: false,
    averages: {
      pm2_5: pm25Rolling24hAvg,
      pm10: pm10Rolling24hAvg,
      no2: hasEnoughRollingHistory ? averageValid(trailing24.map((p) => p.no2)) : null,
      so2: hasEnoughRollingHistory ? averageValid(trailing24.map((p) => p.so2)) : null,
      co: hasEnoughRollingHistory ? averageValid(trailing8.map((p) => p.co)) : null,
      o3: hasEnoughRollingHistory ? averageValid(trailing8.map((p) => p.o3)) : null,
    },
  });

  const usAqiVal = finiteOrNull(aq.current?.us_aqi);
  const euAqiVal = finiteOrNull(aq.current?.european_aqi);

  const usSubAttribution = extractOpenMeteoSubIndices(aq, US_SUBINDEX_FIELDS, usAqiVal);
  const euSubAttribution = extractOpenMeteoSubIndices(aq, EU_SUBINDEX_FIELDS, euAqiVal);

  const inDominantId: PollutantId | null =
    naqiCalc.aqi !== null && naqiCalc.dominantPollutant !== null
      ? naqiCalc.dominantPollutant
      : null;

  const inNaqiIndex: AqiIndexValue = {
    standard: 'IN_NAQI',
    standardName: 'Indian NAQI (24h Modeled Estimate)',
    value: naqiCalc.aqi,
    category: getIndianNaqiCategory(naqiCalc.aqi),
    dataType: 'modeled',
    isOfficialStationCalculation: false,
    note:
      naqiCalc.aqi !== null
        ? 'Estimated from trailing 24h/8h modeled concentrations using CPCB breakpoints. Not a live CPCB ground monitoring station reading.'
        : naqiCalc.reason,
    dominantPollutant: inDominantId,
    dominantPollutantLabel: inDominantId ? POLLUTANT_META[inDominantId].formula : null,
    subIndices: naqiCalc.aqi !== null ? naqiCalc.subIndices : {},
  };

  const usAqiIndex: AqiIndexValue = {
    standard: 'US_AQI',
    standardName: 'US EPA AQI',
    value: usAqiVal,
    category: getUsAqiCategory(usAqiVal),
    dataType: 'modeled',
    isOfficialStationCalculation: false,
    note: 'Modeled US EPA AQI provided by Open-Meteo CAMS (24h rolling PM2.5/PM10, 8h O3/CO, 1h NO2/SO2).',
    dominantPollutant: usSubAttribution.dominantPollutant,
    dominantPollutantLabel: usSubAttribution.dominantPollutantLabel,
    subIndices: usSubAttribution.subIndices,
  };

  const euAqiIndex: AqiIndexValue = {
    standard: 'EU_EAQI',
    standardName: 'European AQI',
    value: euAqiVal,
    category: getEuEaqiCategory(euAqiVal),
    dataType: 'modeled',
    isOfficialStationCalculation: false,
    note: 'Modeled European Air Quality Index provided by Open-Meteo CAMS (hourly EEA pollutant bands, distinct from long-term annual or 24h regulatory limits).',
    dominantPollutant: euSubAttribution.dominantPollutant,
    dominantPollutantLabel: euSubAttribution.dominantPollutantLabel,
    subIndices: euSubAttribution.subIndices,
  };

  // For Indian locations with valid 24h/8h modeled rolling history, show the clearly labeled
  // Indian NAQI (24h Modeled Estimate) as primary if valid, otherwise fall back to US EPA AQI.
  const primaryAqi: AqiIndexValue =
    isIndia && inNaqiIndex.value !== null ? inNaqiIndex : usAqiIndex;

  return {
    primaryAqi,
    availableIndices: {
      IN_NAQI: inNaqiIndex,
      US_AQI: usAqiIndex,
      EU_EAQI: euAqiIndex,
    },
    pm25Rolling24hAvg,
    pm10Rolling24hAvg,
    usAqiVal,
  };
}

function createPollutantReading(id: PollutantId, value: number | null): PollutantReading {
  const meta = POLLUTANT_META[id];
  return {
    id,
    label: meta.label,
    formula: meta.formula,
    value,
    unit: meta.unit,
    averagingPeriod: meta.period,
    subIndexNAQI: computeCpcbSubIndex(id, value),
    statusNote: describePollutantLevel(id, value),
  };
}

function buildPollutantReadings(
  currentValues: Record<PollutantId, number | null>
): Record<PollutantId, PollutantReading> {
  return {
    pm2_5: createPollutantReading('pm2_5', currentValues.pm2_5),
    pm10: createPollutantReading('pm10', currentValues.pm10),
    no2: createPollutantReading('no2', currentValues.no2),
    o3: createPollutantReading('o3', currentValues.o3),
    co: createPollutantReading('co', currentValues.co),
    so2: createPollutantReading('so2', currentValues.so2),
    nh3: createPollutantReading('nh3', currentValues.nh3),
  };
}

/**
 * Validates and normalizes raw Open-Meteo CAMS air-quality and weather payloads into the app's
 * unified telemetry model.
 *
 * Key invariants:
 * - Converts Open-Meteo carbon monoxide from µg/m³ to mg/m³ for CPCB alignment (NH3 stays null as unsupported).
 * - Marks hourly points within the trailing 30-minute boundary as `isFuture` so the current hour remains plannable.
 * - Estimates modeled Indian NAQI only when trailing history meets minimum coverage (>=18h of 24h, >=6h of 8h);
 *   otherwise Indian locations cleanly fall back to modeled `US_AQI` as `primaryAqi`.
 * - Missing weather data degrades to null fields without failing air-quality normalization.
 *
 * @throws {AirQualityDataError} With code 'MALFORMED_RESPONSE' if `aqRaw` is not an object or lacks both `current` and `hourly`.
 */
export function normalizeOpenMeteoData(
  aqRaw: unknown,
  weatherRaw: unknown | null,
  location: LocationInfo,
  nowMs: number = Date.now()
): NormalizedAirQualityData {
  if (!aqRaw || typeof aqRaw !== 'object') {
    throw new AirQualityDataError('Invalid air quality API payload received.', 'MALFORMED_RESPONSE');
  }

  const aq = aqRaw as OpenMeteoAirQualityRaw;
  if (!aq.current && !aq.hourly) {
    throw new AirQualityDataError('Air quality response is missing both current and hourly data.', 'MALFORMED_RESPONSE');
  }

  const timestampIso = toUtcIsoFromLocal(aq.current?.time, aq.utc_offset_seconds);
  const { ageMinutes, freshness } = evaluateFreshness(timestampIso, nowMs);
  const currentValues = parseCurrentPollutants(aq.current);
  const { weather, hourlyMap } = normalizeWeatherContext(weatherRaw);
  const hourly = normalizeHourlyPoints(aq, hourlyMap, nowMs);

  const {
    primaryAqi,
    availableIndices,
    pm25Rolling24hAvg,
    pm10Rolling24hAvg,
    usAqiVal,
  } = buildNormalizedIndices(aq, hourly, location.isIndia);

  const pollutants = buildPollutantReadings(currentValues);

  // Dominant pollutant always matches primaryAqi's own standard (never fabricated from CPCB for US/EU)
  const dominantId: PollutantId | null = primaryAqi.dominantPollutant ?? null;

  // Compute upcoming 24h trend using hourly US AQI (consistently available across all hours)
  const upcoming24 = hourly.filter((h) => h.isFuture).slice(0, 24);
  const trend = computeTrendSummary(upcoming24, usAqiVal);

  return {
    location: {
      ...location,
      timezone: aq.timezone || location.timezone,
    },
    provenance: {
      providerName: 'Open-Meteo / Copernicus CAMS',
      dataType: 'modeled',
      stationName: null,
      timestampIso,
      fetchedAtIso: new Date(nowMs).toISOString(),
      ageMinutes,
      freshness,
      isCached: false,
      explanation:
        'Regional atmospheric model grid (~10–40 km resolution). Represents modeled ambient conditions rather than a street-level CPCB monitoring station.',
    },
    primaryAqi,
    availableIndices,
    dominantPollutant: dominantId,
    dominantPollutantLabel: dominantId ? POLLUTANT_META[dominantId].formula : null,
    pollutants,
    weather,
    hourly,
    trend,
    pm25Rolling24hAvg,
    pm10Rolling24hAvg,
  };
}

function computeTrendSummary(upcoming24: HourlyAirQualityPoint[], currentUsAqi: number | null): TrendSummary {
  const validUpcoming = upcoming24.filter((p) => p.usAqi !== null);
  if (validUpcoming.length < 4 || currentUsAqi === null) {
    return {
      direction: 'insufficient',
      deltaNext6h: null,
      peakUpcomingAqi: null,
      peakUpcomingTime: null,
      bestUpcomingAqi: null,
      bestUpcomingTime: null,
      summaryText: 'Hourly forecast trend is currently unavailable for this location.',
    };
  }

  const next6 = validUpcoming.slice(0, 6);
  const target6h = next6[next6.length - 1];
  const deltaNext6h = target6h.usAqi !== null ? Math.round(target6h.usAqi - currentUsAqi) : null;

  let peak = validUpcoming[0];
  let best = validUpcoming[0];
  for (const pt of validUpcoming) {
    if ((pt.usAqi ?? -1) > (peak.usAqi ?? -1)) peak = pt;
    if ((pt.usAqi ?? Infinity) < (best.usAqi ?? Infinity)) best = pt;
  }

  let direction: TrendSummary['direction'] = 'steady';
  let summaryText = `Air quality is projected to stay relatively steady over the next 6 hours (US AQI near ${target6h.usAqi}).`;
  if (deltaNext6h !== null) {
    if (deltaNext6h <= -10) {
      direction = 'improving';
      summaryText = `Conditions are projected to improve over the next 6 hours (US AQI dropping by ${Math.abs(deltaNext6h)} points), with cleaner air around ${best.hourLabel}.`;
    } else if (deltaNext6h >= 10) {
      direction = 'worsening';
      summaryText = `Pollution is projected to build over the next 6 hours (US AQI rising by ${deltaNext6h} points), peaking near ${peak.hourLabel}.`;
    }
  }

  return {
    direction,
    deltaNext6h,
    peakUpcomingAqi: peak.usAqi !== null ? Math.round(peak.usAqi) : null,
    peakUpcomingTime: `${peak.hourLabel} (${peak.dateLabel})`,
    bestUpcomingAqi: best.usAqi !== null ? Math.round(best.usAqi) : null,
    bestUpcomingTime: `${best.hourLabel} (${best.dateLabel})`,
    summaryText,
  };
}
