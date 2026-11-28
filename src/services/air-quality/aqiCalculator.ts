import type { AqiCategoryMeta, AqiStandard, PollutantId } from '../../types/airQuality';

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

/**
 * Official CPCB (Central Pollution Control Board, India) National AQI breakpoints.
 * Units:
 * - pm2_5, pm10, no2, so2, o3, nh3: µg/m³
 * - co: mg/m³
 */
const CPCB_BREAKPOINTS: Record<PollutantId, Breakpoint[]> = {
  pm2_5: [
    { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
    { cLow: 31, cHigh: 60, iLow: 51, iHigh: 100 },
    { cLow: 61, cHigh: 90, iLow: 101, iHigh: 200 },
    { cLow: 91, cHigh: 120, iLow: 201, iHigh: 300 },
    { cLow: 121, cHigh: 250, iLow: 301, iHigh: 400 },
    { cLow: 251, cHigh: 500, iLow: 401, iHigh: 500 },
  ],
  pm10: [
    { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
    { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100 },
    { cLow: 101, cHigh: 250, iLow: 101, iHigh: 200 },
    { cLow: 251, cHigh: 350, iLow: 201, iHigh: 300 },
    { cLow: 351, cHigh: 430, iLow: 301, iHigh: 400 },
    { cLow: 431, cHigh: 600, iLow: 401, iHigh: 500 },
  ],
  no2: [
    { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
    { cLow: 41, cHigh: 80, iLow: 51, iHigh: 100 },
    { cLow: 81, cHigh: 180, iLow: 101, iHigh: 200 },
    { cLow: 181, cHigh: 280, iLow: 201, iHigh: 300 },
    { cLow: 281, cHigh: 400, iLow: 301, iHigh: 400 },
    { cLow: 401, cHigh: 800, iLow: 401, iHigh: 500 },
  ],
  o3: [
    { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
    { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100 },
    { cLow: 101, cHigh: 168, iLow: 101, iHigh: 200 },
    { cLow: 169, cHigh: 208, iLow: 201, iHigh: 300 },
    { cLow: 209, cHigh: 748, iLow: 301, iHigh: 400 },
    { cLow: 749, cHigh: 1000, iLow: 401, iHigh: 500 },
  ],
  co: [
    { cLow: 0, cHigh: 1.0, iLow: 0, iHigh: 50 },
    { cLow: 1.1, cHigh: 2.0, iLow: 51, iHigh: 100 },
    { cLow: 2.1, cHigh: 10.0, iLow: 101, iHigh: 200 },
    { cLow: 10.1, cHigh: 17.0, iLow: 201, iHigh: 300 },
    { cLow: 17.1, cHigh: 34.0, iLow: 301, iHigh: 400 },
    { cLow: 34.1, cHigh: 50.0, iLow: 401, iHigh: 500 },
  ],
  so2: [
    { cLow: 0, cHigh: 40, iLow: 0, iHigh: 50 },
    { cLow: 41, cHigh: 80, iLow: 51, iHigh: 100 },
    { cLow: 81, cHigh: 380, iLow: 101, iHigh: 200 },
    { cLow: 381, cHigh: 800, iLow: 201, iHigh: 300 },
    { cLow: 801, cHigh: 1600, iLow: 301, iHigh: 400 },
    { cLow: 1601, cHigh: 2400, iLow: 401, iHigh: 500 },
  ],
  nh3: [
    { cLow: 0, cHigh: 200, iLow: 0, iHigh: 50 },
    { cLow: 201, cHigh: 400, iLow: 51, iHigh: 100 },
    { cLow: 401, cHigh: 800, iLow: 101, iHigh: 200 },
    { cLow: 801, cHigh: 1200, iLow: 201, iHigh: 300 },
    { cLow: 1201, cHigh: 1800, iLow: 301, iHigh: 400 },
    { cLow: 1801, cHigh: 2400, iLow: 401, iHigh: 500 },
  ],
};

/**
 * Computes an individual pollutant's Indian CPCB NAQI sub-index (0–500).
 * Concentrations are rounded to official CPCB table precision (1 decimal for CO,
 * integer for all others) so values do not fall into discrete gaps between brackets
 * (e.g. 30 vs 31 µg/m³), and concentrations above the upper breakpoint clamp at 500.
 *
 * @returns Sub-index integer (0–500), or null for null/non-finite/negative inputs.
 */
export function computeCpcbSubIndex(pollutant: PollutantId, concentration: number | null): number | null {
  if (concentration === null || !Number.isFinite(concentration) || concentration < 0) {
    return null;
  }

  const table = CPCB_BREAKPOINTS[pollutant];
  // Match CPCB bracket precision so fractional readings never slip between integer breakpoints
  const rounded = pollutant === 'co' ? Math.round(concentration * 10) / 10 : Math.round(concentration);

  for (const bp of table) {
    if (rounded >= bp.cLow && rounded <= bp.cHigh) {
      const ratio = (bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow);
      return Math.round(bp.iLow + ratio * (rounded - bp.cLow));
    }
  }

  // Above upper breakpoint: cap at 500 per CPCB scale ceiling
  const last = table[table.length - 1];
  if (rounded > last.cHigh) {
    return 500;
  }
  return null;
}

export interface IndianNaqiCalculationInput {
  /** Must be true only when inputs represent proper 24-hr (or 8-hr CO/O3) monitoring averages */
  hasValidAveragingPeriods: boolean;
  /** Distinguish station-measured data from atmospheric model points */
  isMeasuredStationData: boolean;
  averages: Partial<Record<PollutantId, number | null>>;
}

export interface IndianNaqiCalculationResult {
  aqi: number | null;
  dominantPollutant: PollutantId | null;
  subIndices: Partial<Record<PollutantId, number>>;
  validPollutantCount: number;
  isValidOfficialInput: boolean;
  reason: string;
}

/**
 * Calculates Indian National AQI (NAQI) strictly per CPCB methodology:
 * - Requires proper averaging periods (24h for PM2.5, PM10, NO2, SO2, NH3; 8h max for CO, O3)
 * - Requires at least 3 pollutants, including at least one of PM2.5 or PM10
 * - Refuses to produce a fake CPCB AQI from incompatible instantaneous/hourly model values
 */
export function calculateIndianNAQI(input: IndianNaqiCalculationInput): IndianNaqiCalculationResult {
  if (!input.hasValidAveragingPeriods) {
    return {
      aqi: null,
      dominantPollutant: null,
      subIndices: {},
      validPollutantCount: 0,
      isValidOfficialInput: false,
      reason: 'Insufficient averaging period: CPCB NAQI requires 24-hour (PM/NO2/SO2/NH3) and 8-hour (CO/O3) averages.',
    };
  }

  const subIndices: Partial<Record<PollutantId, number>> = {};
  for (const key of Object.keys(input.averages) as PollutantId[]) {
    const val = input.averages[key] ?? null;
    const sub = computeCpcbSubIndex(key, val);
    if (sub !== null) {
      subIndices[key] = sub;
    }
  }

  const validKeys = Object.keys(subIndices) as PollutantId[];
  const hasParticulate = subIndices.pm2_5 !== undefined || subIndices.pm10 !== undefined;

  if (validKeys.length < 3 || !hasParticulate) {
    return {
      aqi: null,
      dominantPollutant: null,
      subIndices,
      validPollutantCount: validKeys.length,
      isValidOfficialInput: false,
      reason: 'CPCB NAQI requires at least 3 pollutants including PM2.5 or PM10.',
    };
  }

  let maxSub = -1;
  let dominant: PollutantId | null = null;
  for (const key of validKeys) {
    const score = subIndices[key]!;
    if (score > maxSub) {
      maxSub = score;
      dominant = key;
    }
  }

  return {
    aqi: maxSub,
    dominantPollutant: dominant,
    subIndices,
    validPollutantCount: validKeys.length,
    isValidOfficialInput: input.isMeasuredStationData,
    reason: input.isMeasuredStationData
      ? 'Calculated using CPCB National AQI breakpoints from station-averaged measurements.'
      : 'Calculated from modeled 24h/8h rolling averages using CPCB breakpoints (not a ground monitoring station).',
  };
}

export function getIndianNaqiCategory(aqi: number | null): AqiCategoryMeta | null {
  if (aqi === null || !Number.isFinite(aqi) || aqi < 0) return null;
  const v = Math.round(aqi);

  if (v <= 50) {
    return {
      standard: 'IN_NAQI',
      label: 'Good',
      rangeLabel: '0–50',
      summary: 'Minimal impact. Air is clean for routine outdoor activities.',
      severityLevel: 1,
      textColorClass: 'text-emerald-700 dark:text-emerald-300',
      bgTintClass: 'bg-emerald-50 dark:bg-emerald-950/40',
      borderTintClass: 'border-emerald-200 dark:border-emerald-800/60',
      accentHex: '#059669',
    };
  }
  if (v <= 100) {
    return {
      standard: 'IN_NAQI',
      label: 'Satisfactory',
      rangeLabel: '51–100',
      summary: 'Minor breathing discomfort possible for unusually sensitive people.',
      severityLevel: 2,
      textColorClass: 'text-teal-700 dark:text-teal-300',
      bgTintClass: 'bg-teal-50 dark:bg-teal-950/40',
      borderTintClass: 'border-teal-200 dark:border-teal-800/60',
      accentHex: '#0D9488',
    };
  }
  if (v <= 200) {
    return {
      standard: 'IN_NAQI',
      label: 'Moderate',
      rangeLabel: '101–200',
      summary: 'Breathing discomfort possible for people with lung or heart conditions, children, and older adults.',
      severityLevel: 3,
      textColorClass: 'text-amber-700 dark:text-amber-300',
      bgTintClass: 'bg-amber-50 dark:bg-amber-950/40',
      borderTintClass: 'border-amber-200 dark:border-amber-800/60',
      accentHex: '#D97706',
    };
  }
  if (v <= 300) {
    return {
      standard: 'IN_NAQI',
      label: 'Poor',
      rangeLabel: '201–300',
      summary: 'Breathing discomfort likely on prolonged exposure; limit strenuous outdoor exertion.',
      severityLevel: 4,
      textColorClass: 'text-orange-700 dark:text-orange-300',
      bgTintClass: 'bg-orange-50 dark:bg-orange-950/40',
      borderTintClass: 'border-orange-200 dark:border-orange-800/60',
      accentHex: '#EA580C',
    };
  }
  if (v <= 400) {
    return {
      standard: 'IN_NAQI',
      label: 'Very Poor',
      rangeLabel: '301–400',
      summary: 'Respiratory illness risk increases on prolonged exposure; avoid vigorous outdoor activity.',
      severityLevel: 5,
      textColorClass: 'text-rose-700 dark:text-rose-300',
      bgTintClass: 'bg-rose-50 dark:bg-rose-950/40',
      borderTintClass: 'border-rose-200 dark:border-rose-800/60',
      accentHex: '#E11D48',
    };
  }
  return {
    standard: 'IN_NAQI',
    label: 'Severe',
    rangeLabel: '401–500',
    summary: 'Affects healthy people and seriously impacts those with existing respiratory or heart conditions.',
    severityLevel: 6,
    textColorClass: 'text-red-800 dark:text-red-300',
    bgTintClass: 'bg-red-50 dark:bg-red-950/50',
    borderTintClass: 'border-red-300 dark:border-red-800/70',
    accentHex: '#B91C1C',
  };
}

export function getUsAqiCategory(aqi: number | null): AqiCategoryMeta | null {
  if (aqi === null || !Number.isFinite(aqi) || aqi < 0) return null;
  const v = Math.round(aqi);

  if (v <= 50) {
    return {
      standard: 'US_AQI',
      label: 'Good',
      rangeLabel: '0–50',
      summary: 'Air quality is satisfactory and poses little or no risk.',
      severityLevel: 1,
      textColorClass: 'text-emerald-700 dark:text-emerald-300',
      bgTintClass: 'bg-emerald-50 dark:bg-emerald-950/40',
      borderTintClass: 'border-emerald-200 dark:border-emerald-800/60',
      accentHex: '#059669',
    };
  }
  if (v <= 100) {
    return {
      standard: 'US_AQI',
      label: 'Moderate',
      rangeLabel: '51–100',
      summary: 'Acceptable air quality; unusually sensitive individuals may experience mild symptoms.',
      severityLevel: 2,
      textColorClass: 'text-amber-700 dark:text-amber-300',
      bgTintClass: 'bg-amber-50 dark:bg-amber-950/40',
      borderTintClass: 'border-amber-200 dark:border-amber-800/60',
      accentHex: '#D97706',
    };
  }
  if (v <= 150) {
    return {
      standard: 'US_AQI',
      label: 'Unhealthy for Sensitive Groups',
      rangeLabel: '101–150',
      summary: 'Sensitive groups may experience health effects; general public is less likely to be affected.',
      severityLevel: 3,
      textColorClass: 'text-orange-700 dark:text-orange-300',
      bgTintClass: 'bg-orange-50 dark:bg-orange-950/40',
      borderTintClass: 'border-orange-200 dark:border-orange-800/60',
      accentHex: '#EA580C',
    };
  }
  if (v <= 200) {
    return {
      standard: 'US_AQI',
      label: 'Unhealthy',
      rangeLabel: '151–200',
      summary: 'Everyone may begin to experience health effects; sensitive groups may face stronger effects.',
      severityLevel: 4,
      textColorClass: 'text-rose-700 dark:text-rose-300',
      bgTintClass: 'bg-rose-50 dark:bg-rose-950/40',
      borderTintClass: 'border-rose-200 dark:border-rose-800/60',
      accentHex: '#E11D48',
    };
  }
  if (v <= 300) {
    return {
      standard: 'US_AQI',
      label: 'Very Unhealthy',
      rangeLabel: '201–300',
      summary: 'Health alert: the risk of health effects is increased for everyone.',
      severityLevel: 5,
      textColorClass: 'text-red-800 dark:text-red-300',
      bgTintClass: 'bg-red-50 dark:bg-red-950/50',
      borderTintClass: 'border-red-300 dark:border-red-800/70',
      accentHex: '#B91C1C',
    };
  }
  return {
    standard: 'US_AQI',
    label: 'Hazardous',
    rangeLabel: '301+',
    summary: 'Health warning of emergency conditions; everyone is more likely to be affected.',
    severityLevel: 6,
    textColorClass: 'text-red-900 dark:text-red-200',
    bgTintClass: 'bg-red-100 dark:bg-red-950/70',
    borderTintClass: 'border-red-400 dark:border-red-700',
    accentHex: '#991B1B',
  };
}

export function getEuEaqiCategory(aqi: number | null): AqiCategoryMeta | null {
  if (aqi === null || !Number.isFinite(aqi) || aqi < 0) return null;
  const v = Math.round(aqi);

  if (v <= 20) {
    return {
      standard: 'EU_EAQI',
      label: 'Good',
      rangeLabel: '0–20',
      summary: 'Low pollutant levels under European Air Quality Index.',
      severityLevel: 1,
      textColorClass: 'text-emerald-700 dark:text-emerald-300',
      bgTintClass: 'bg-emerald-50 dark:bg-emerald-950/40',
      borderTintClass: 'border-emerald-200 dark:border-emerald-800/60',
      accentHex: '#059669',
    };
  }
  if (v <= 40) {
    return {
      standard: 'EU_EAQI',
      label: 'Fair',
      rangeLabel: '21–40',
      summary: 'Generally good air quality for most activities.',
      severityLevel: 2,
      textColorClass: 'text-teal-700 dark:text-teal-300',
      bgTintClass: 'bg-teal-50 dark:bg-teal-950/40',
      borderTintClass: 'border-teal-200 dark:border-teal-800/60',
      accentHex: '#0D9488',
    };
  }
  if (v <= 60) {
    return {
      standard: 'EU_EAQI',
      label: 'Moderate',
      rangeLabel: '41–60',
      summary: 'Moderate particulate or gas levels; monitor sensitive symptoms.',
      severityLevel: 3,
      textColorClass: 'text-amber-700 dark:text-amber-300',
      bgTintClass: 'bg-amber-50 dark:bg-amber-950/40',
      borderTintClass: 'border-amber-200 dark:border-amber-800/60',
      accentHex: '#D97706',
    };
  }
  if (v <= 80) {
    return {
      standard: 'EU_EAQI',
      label: 'Poor',
      rangeLabel: '61–80',
      summary: 'Consider reducing intense outdoor exertion.',
      severityLevel: 4,
      textColorClass: 'text-orange-700 dark:text-orange-300',
      bgTintClass: 'bg-orange-50 dark:bg-orange-950/40',
      borderTintClass: 'border-orange-200 dark:border-orange-800/60',
      accentHex: '#EA580C',
    };
  }
  if (v <= 100) {
    return {
      standard: 'EU_EAQI',
      label: 'Very Poor',
      rangeLabel: '81–100',
      summary: 'Elevated pollution; reduce prolonged outdoor activity.',
      severityLevel: 5,
      textColorClass: 'text-rose-700 dark:text-rose-300',
      bgTintClass: 'bg-rose-50 dark:bg-rose-950/40',
      borderTintClass: 'border-rose-200 dark:border-rose-800/60',
      accentHex: '#E11D48',
    };
  }
  return {
    standard: 'EU_EAQI',
    label: 'Extremely Poor',
    rangeLabel: '100+',
    summary: 'High pollution load; avoid strenuous outdoor activity.',
    severityLevel: 6,
    textColorClass: 'text-red-800 dark:text-red-300',
    bgTintClass: 'bg-red-50 dark:bg-red-950/50',
    borderTintClass: 'border-red-300 dark:border-red-800/70',
    accentHex: '#B91C1C',
  };
}

export function getCategoryForStandard(standard: AqiStandard, value: number | null): AqiCategoryMeta | null {
  if (standard === 'IN_NAQI') return getIndianNaqiCategory(value);
  if (standard === 'US_AQI') return getUsAqiCategory(value);
  return getEuEaqiCategory(value);
}

/**
 * Assesses an instantaneous/hourly pollutant concentration against CPCB 24h/8h reference bands
 * purely as an indicative reference (never misrepresented as official 24h/8h CPCB compliance).
 */
export function describePollutantLevel(id: PollutantId, value: number | null): string {
  if (value === null) return 'Not reported by source';
  const sub = computeCpcbSubIndex(id, value);
  if (sub === null) return 'Reading invalid';
  if (sub <= 50) return 'Below CPCB 24h/8h Good benchmark (1h modeled, indicative)';
  if (sub <= 100) return 'Below CPCB 24h/8h Satisfactory limit (1h modeled, indicative)';
  if (sub <= 200) return 'Above CPCB 24h/8h Satisfactory limit (Moderate band, 1h modeled)';
  if (sub <= 300) return 'High vs CPCB 24h/8h Poor benchmark (1h modeled)';
  if (sub <= 400) return 'Very high vs CPCB 24h/8h Very Poor benchmark (1h modeled)';
  return 'Extreme vs CPCB 24h/8h Severe benchmark (1h modeled)';
}
