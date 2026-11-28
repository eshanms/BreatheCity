import type { PollutantId, AqiStandard } from '../../types/airQuality';
import type { ActivityType, DecisionInput, DecisionOutcome, DecisionResult, SensitivityGroup } from '../../types/decision';

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  commute: 'Daily Commute',
  walking: 'Walking',
  running: 'Running / Jogging',
  cycling: 'Cycling',
  outdoor_sports: 'Outdoor Sports',
  school_college: 'School or College',
  outdoor_work: 'Outdoor Work',
};

export const SENSITIVITY_LABELS: Record<SensitivityGroup, string> = {
  general: 'General Adult',
  sensitive: 'Sensitive (Asthma / Respiratory)',
  children_elderly: 'Children or Older Adults',
};

interface CurveAnchor {
  c: number;
  score: number;
}

/**
 * Evaluates a valid, non-negative concentration on a strictly monotonic piecewise-linear
 * internal 0–500 risk curve. Returns null for null, undefined, NaN, Infinity, or negative inputs.
 */
function evaluatePiecewiseRisk(concentration: number | null | undefined, anchors: CurveAnchor[]): number | null {
  if (concentration === null || concentration === undefined || !Number.isFinite(concentration) || concentration < 0) {
    return null;
  }
  if (concentration <= anchors[0].c) {
    return anchors[0].score;
  }
  for (let i = 1; i < anchors.length; i++) {
    const prev = anchors[i - 1];
    const curr = anchors[i];
    if (concentration <= curr.c) {
      const span = curr.c - prev.c;
      if (span <= 0) return curr.score;
      return prev.score + ((concentration - prev.c) / span) * (curr.score - prev.score);
    }
  }
  return anchors[anchors.length - 1].score;
}

function validNonNegative(val: number | null | undefined): number | null {
  if (val === null || val === undefined || !Number.isFinite(val) || val < 0) {
    return null;
  }
  return val;
}

/**
 * Product-specific continuous risk curves (0–500 unified internal scale) informed by
 * WHO 2021 / WHO 2005 AQGs, US EPA May 2024 AQI (EPA-454/B-24-002), CPCB NAQI, and EEA 2024 EAQI bands.
 * Note: These are conservative 0–500 activity-planning heuristics applied to 1-hour ambient
 * modeled or station concentrations—not official 24h/8h regulatory AQI equivalence or a medical risk model.
 */
const PM25_CURVE: CurveAnchor[] = [
  { c: 0, score: 0 },
  { c: 9.0, score: 50 },    // US EPA May 2024 (EPA-454/B-24-002) Good upper limit (AQI 50)
  { c: 25.0, score: 72 },   // Transitional moderate particulate inflection
  { c: 35.4, score: 100 },  // US EPA May 2024 Moderate upper limit (AQI 100)
  { c: 55.4, score: 150 },  // US EPA May 2024 USG upper limit (AQI 150; CPCB 24h Satisfactory = 60)
  { c: 125.4, score: 200 }, // US EPA May 2024 Unhealthy upper limit (AQI 200)
  { c: 225.4, score: 300 }, // US EPA May 2024 Very Unhealthy upper limit (AQI 300)
  { c: 325.4, score: 400 }, // Conservative 1h product plateau (note: under 24h EPA-454/B-24-002, 325.4 µg/m³ = AQI 500)
  { c: 500.0, score: 500 }, // Product ceiling (above regulatory breakpoints; ensures max-scale continuity)
];

const PM10_CURVE: CurveAnchor[] = [
  { c: 0, score: 0 },
  { c: 45, score: 45 },     // WHO 2021 24h AQG (45 µg/m³)
  { c: 54, score: 50 },     // US EPA Good upper limit (54 µg/m³ = AQI 50; CPCB 24h Good = 50)
  { c: 100, score: 88 },    // CPCB 24h Satisfactory limit (100 µg/m³)
  { c: 154, score: 118 },   // US EPA Moderate upper limit (154 µg/m³ = AQI 100)
  { c: 250, score: 175 },   // CPCB 24h Moderate upper (250 µg/m³; US EPA USG = 254)
  { c: 350, score: 235 },   // CPCB 24h Poor upper (350 µg/m³; US EPA Unhealthy = 354) -> POSTPONE threshold
  { c: 430, score: 310 },   // CPCB 24h Very Poor upper (430 µg/m³; US EPA Very Unhealthy = 424)
  { c: 600, score: 500 }, // CPCB 24h Severe upper (600 µg/m³)
];

const O3_CURVE: CurveAnchor[] = [
  { c: 0, score: 0 },
  { c: 60, score: 48 },     // EEA 2024 1h Good upper reference (60 µg/m³; CPCB 8h Good = 50)
  { c: 100, score: 85 },    // WHO 2021 8h AQG / EEA 1h Fair upper / CPCB 8h Satisfactory (100 µg/m³)
  { c: 140, score: 128 },   // ~US EPA 8h 70 ppb (~137–140 µg/m³ at 25°C) Moderate upper reference
  { c: 168, score: 160 },   // CPCB 8h Moderate upper (168 µg/m³)
  { c: 208, score: 210 },   // CPCB 8h Poor upper (208 µg/m³; above EEA 1h Poor upper 180)
  { c: 240, score: 250 },   // Conservative acute 1h ozone anchor -> POSTPONE even for low/short exertion
  { c: 400, score: 350 },   // Conservative severe 1h ozone anchor (~204 ppb 1h ≈ 400 µg/m³ corresponds to US EPA 1h AQI 200)
  { c: 600, score: 500 },
];

const NO2_CURVE: CurveAnchor[] = [
  { c: 0, score: 0 },
  { c: 25, score: 30 },     // WHO 2021 24h AQG / EEA 1h Fair threshold reference (25 µg/m³)
  { c: 40, score: 42 },     // CPCB 24h Good / EEA 1h Good–Fair reference (40 µg/m³)
  { c: 80, score: 90 },     // CPCB 24h Satisfactory upper (80 µg/m³) used as conservative 1h heuristic
  { c: 150, score: 150 },   // Product 1h traffic-corridor elevated anchor (between EEA Moderate/Poor & WHO 1h)
  { c: 200, score: 195 },   // WHO 2005/2021 1h guideline (200 µg/m³) / EU 1h limit
  { c: 280, score: 250 },   // CPCB 24h Poor upper (280 µg/m³) adapted as acute 1h POSTPONE threshold
  { c: 400, score: 320 },   // CPCB 24h Very Poor upper (400 µg/m³) / EEA Very Poor upper
  { c: 850, score: 500 },   // Conservative extreme NO2 product ceiling
];

const SO2_CURVE: CurveAnchor[] = [
  { c: 0, score: 0 },
  { c: 40, score: 45 },     // WHO 2021 24h AQG / CPCB 24h Good / EEA 1h Good upper (40 µg/m³)
  { c: 80, score: 75 },     // CPCB 24h Satisfactory (80 µg/m³; ~US EPA 1h 35 ppb ≈ 92 µg/m³)
  { c: 190, score: 130 },   // ~US EPA 1h 75 ppb (196 µg/m³ = AQI 100) / near EEA 1h Moderate/Poor reference
  { c: 275, score: 180 },   // Conservative 1h acute respiratory anchor (below WHO 10-min 500 µg/m³)
  { c: 380, score: 235 },   // CPCB 24h Moderate upper (380 µg/m³) adapted as 1h POSTPONE threshold
  { c: 500, score: 300 },   // WHO 2021 10-min acute bronchoconstriction guideline (500 µg/m³)
  { c: 800, score: 400 },   // CPCB 24h Poor upper (800 µg/m³) heuristic (note: US EPA AQI >= 200 uses 24h SO2)
  { c: 1200, score: 500 },
];

// CO input unit is mg/m³ (WHO 2021 24h 4 mg/m³, WHO 8h 10 mg/m³, WHO 1h 35 mg/m³, CPCB 8h 1/2/10/17/34/50 mg/m³)
const CO_CURVE: CurveAnchor[] = [
  { c: 0, score: 0 },
  { c: 1.0, score: 40 },    // CPCB 8h Good (1.0 mg/m³)
  { c: 2.0, score: 65 },    // CPCB 8h Satisfactory (2.0 mg/m³)
  { c: 4.0, score: 95 },    // WHO 2021 24h AQG (4.0 mg/m³)
  { c: 10.0, score: 155 },  // WHO 8h AQG / EU 8h limit / CPCB 8h Moderate (10.0 mg/m³)
  { c: 17.0, score: 235 },  // CPCB 8h Poor upper (17.0 mg/m³) -> POSTPONE even for low/short exertion
  { c: 34.0, score: 350 },  // CPCB 8h Very Poor (34.0 mg/m³) / near WHO 1h guideline (35 mg/m³)
  { c: 50.0, score: 500 },
];

export function pm25ToRiskScore(pm25: number): number {
  return evaluatePiecewiseRisk(pm25, PM25_CURVE) ?? 0;
}

export function pm10ToRiskScore(pm10: number): number {
  return evaluatePiecewiseRisk(pm10, PM10_CURVE) ?? 0;
}

export function o3ToRiskScore(o3: number): number {
  return evaluatePiecewiseRisk(o3, O3_CURVE) ?? 0;
}

export function no2ToRiskScore(no2: number): number {
  return evaluatePiecewiseRisk(no2, NO2_CURVE) ?? 0;
}

export function so2ToRiskScore(so2: number): number {
  return evaluatePiecewiseRisk(so2, SO2_CURVE) ?? 0;
}

export function coToRiskScore(coMgM3: number): number {
  return evaluatePiecewiseRisk(coMgM3, CO_CURVE) ?? 0;
}

/**
 * Normalizes fallback AQI index values onto the unified internal 0–500 risk scale
 * only when all direct pollutant concentrations are unavailable.
 * Aligns IN_NAQI 100 -> 135 (CAUTION ceiling) and 200 -> 215 (POSTPONE threshold), and scales
 * EU_EAQI bands (0–100+) onto matching severity tiers so decision cutoffs stay consistent.
 */
function normalizeFallbackAqiToRisk(aqi: number, standard: AqiStandard): number {
  if (standard === 'EU_EAQI') {
    if (aqi <= 20) return aqi * 2.5;
    if (aqi <= 40) return 50 + (aqi - 20) * 2.5;
    if (aqi <= 60) return 100 + (aqi - 40) * 2.5;
    if (aqi <= 80) return 150 + (aqi - 60) * 2.5;
    if (aqi <= 100) return 200 + (aqi - 80) * 5;
    return Math.min(500, 300 + (aqi - 100) * 4);
  }
  if (standard === 'IN_NAQI') {
    if (aqi <= 50) return aqi;
    if (aqi <= 100) return 50 + ((aqi - 50) / 50) * 85;
    if (aqi <= 200) return 135 + ((aqi - 100) / 100) * 80;
    if (aqi <= 300) return 215 + ((aqi - 200) / 100) * 85;
    return Math.min(500, 300 + aqi - 300);
  }
  return Math.min(500, aqi);
}

interface UnifiedRiskResult {
  baseScore: number | null;
  drivingPollutant: PollutantId | null;
  pollutantScores: Partial<Record<PollutantId, number>>;
}

/**
 * Computes the base environmental risk from the highest-risk valid pollutant across
 * PM2.5, PM10, O3, NO2, SO2, and CO so clean PM2.5 never masks hazardous dust or gas events.
 * Standard-independent whenever direct concentrations are provided.
 */
function toUnifiedRiskScore(input: DecisionInput): UnifiedRiskResult {
  const candidates: Array<{ id: PollutantId; score: number | null }> = [
    { id: 'pm2_5', score: evaluatePiecewiseRisk(input.pm25, PM25_CURVE) },
    { id: 'pm10', score: evaluatePiecewiseRisk(input.pm10, PM10_CURVE) },
    { id: 'o3', score: evaluatePiecewiseRisk(input.o3, O3_CURVE) },
    { id: 'no2', score: evaluatePiecewiseRisk(input.no2, NO2_CURVE) },
    { id: 'so2', score: evaluatePiecewiseRisk(input.so2, SO2_CURVE) },
    { id: 'co', score: evaluatePiecewiseRisk(input.co, CO_CURVE) },
  ];

  const pollutantScores: Partial<Record<PollutantId, number>> = {};
  let maxScore = -1;
  let drivingPollutant: PollutantId | null = null;

  for (const item of candidates) {
    if (item.score !== null) {
      pollutantScores[item.id] = item.score;
      if (item.score > maxScore) {
        maxScore = item.score;
        drivingPollutant = item.id;
      }
    }
  }

  if (maxScore >= 0) {
    return {
      baseScore: maxScore,
      drivingPollutant,
      pollutantScores,
    };
  }

  const validAqi = validNonNegative(input.aqiValue);
  if (validAqi !== null) {
    return {
      baseScore: normalizeFallbackAqiToRisk(validAqi, input.aqiStandard),
      drivingPollutant: input.dominantPollutant,
      pollutantScores,
    };
  }

  return {
    baseScore: null,
    drivingPollutant: null,
    pollutantScores,
  };
}

/**
 * Pure deterministic decision engine for outdoor activity clearance.
 *
 * Scoring & safety invariants:
 * - Evaluates `baseScore` from the single highest-risk pollutant across PM2.5, PM10, O3, NO2, SO2, and CO
 *   so clean PM2.5 cannot hide toxic dust/gas spikes and correlated pollutants are not double-counted.
 * - Independent of UI display AQI standard (`aqiStandard`) whenever direct concentrations exist.
 * - Non-pollutant modifiers (sensitivity, intensity, duration, calm wind, worsening trend) are strictly
 *   non-negative (`>= 0`) so favorable choices can never discount acute ambient pollutant danger.
 * - Maps `effectiveScore` to outcomes: <=75 GO, <=135 CAUTION, <=215 MODIFY, >215 POSTPONE; missing all
 *   readings yields a conservative CAUTION fallback.
 */
export function evaluateActivityDecision(input: DecisionInput): DecisionResult {
  const { baseScore, drivingPollutant, pollutantScores } = toUnifiedRiskScore(input);

  if (baseScore === null) {
    return {
      outcome: 'CAUTION',
      headline: 'Insufficient air data for a definitive clearance',
      recommendation:
        'Air quality readings are currently incomplete. Check local conditions visually and prefer shorter, lower-intensity outdoor exposure until refreshed data arrives.',
      reasons: ['All monitored pollutant concentrations and AQI readings are unavailable or invalid.'],
      adjustments: ['Refresh the feed or switch to an adjacent city station/grid point.'],
      confidenceNote: 'Low confidence due to missing pollutant data.',
      effectiveScore: null,
    };
  }

  const pm25 = validNonNegative(input.pm25);
  const pm10 = validNonNegative(input.pm10);
  const o3 = validNonNegative(input.o3);
  const no2 = validNonNegative(input.no2);
  const so2 = validNonNegative(input.so2);
  const co = validNonNegative(input.co);
  const wind = validNonNegative(input.windSpeedKmh);
  const durationMinutes =
    typeof input.durationMinutes === 'number' && Number.isFinite(input.durationMinutes) && input.durationMinutes >= 0
      ? input.durationMinutes
      : 30;

  const reasons: string[] = [];
  const adjustments: string[] = [];

  // Additive exposure modifiers are strictly >= 0 so low effort/duration never masks hazardous air
  let modifier = 0;

  if (input.sensitivity === 'sensitive') {
    modifier += 35;
    reasons.push('Sensitive respiratory profile lowers safe exposure thresholds.');
  } else if (input.sensitivity === 'children_elderly') {
    modifier += 25;
    reasons.push('Children and older adults experience higher risk at moderate pollution levels.');
  }

  if (input.intensity === 'vigorous') {
    modifier += 30;
    reasons.push('Vigorous breathing rate increases inhaled pollutant dose substantially.');
  } else if (input.intensity === 'moderate') {
    modifier += 12;
  }

  if (durationMinutes >= 90) {
    modifier += 20;
    reasons.push(`Extended exposure duration (${Math.round(durationMinutes)} min) increases cumulative dose.`);
  } else if (durationMinutes >= 45) {
    modifier += 8;
  }

  // Identify primary risk driver and secondary elevated contributors cleanly (max-risk basis, non-additive)
  const pollutantDetails: Array<{
    id: PollutantId;
    value: number | null;
    elevatedThreshold: number;
    formatted: string;
    label: string;
    note?: string;
  }> = [
    {
      id: 'pm2_5',
      value: pm25,
      elevatedThreshold: 35.5, // US EPA 2024 Moderate upper / USG transition (score >= 100)
      formatted: pm25 !== null ? `${pm25.toFixed(1)} µg/m³` : '',
      label: 'Fine particulate matter (PM2.5)',
    },
    {
      id: 'pm10',
      value: pm10,
      elevatedThreshold: 100,
      formatted: pm10 !== null ? `${pm10.toFixed(0)} µg/m³` : '',
      label: 'Coarse particulate / dust load (PM10)',
    },
    {
      id: 'o3',
      value: o3,
      elevatedThreshold: 100,
      formatted: o3 !== null ? `${o3.toFixed(0)} µg/m³` : '',
      label: 'Ground-level ozone (O3)',
      note: 'can irritate airways during outdoor exertion',
    },
    {
      id: 'no2',
      value: no2,
      elevatedThreshold: 60,
      formatted: no2 !== null ? `${no2.toFixed(0)} µg/m³` : '',
      label: 'Nitrogen dioxide (NO2)',
      note: 'roadside corridors may exceed regional grid levels',
    },
    {
      id: 'so2',
      value: so2,
      elevatedThreshold: 80,
      formatted: so2 !== null ? `${so2.toFixed(0)} µg/m³` : '',
      label: 'Sulphur dioxide (SO2)',
      note: 'increases airway irritation risk',
    },
    {
      id: 'co',
      value: co,
      elevatedThreshold: 4.0,
      formatted: co !== null ? `${co.toFixed(1)} mg/m³` : '',
      label: 'Carbon monoxide (CO)',
    },
  ];

  const primaryEntry = drivingPollutant
    ? pollutantDetails.find((item) => item.id === drivingPollutant && item.value !== null)
    : undefined;

  if (
    primaryEntry &&
    primaryEntry.value !== null &&
    (primaryEntry.value >= primaryEntry.elevatedThreshold || (pollutantScores[primaryEntry.id] ?? 0) >= 85)
  ) {
    reasons.push(
      `Primary risk driver: ${primaryEntry.label} at ${primaryEntry.formatted} (highest individual pollutant risk score${primaryEntry.note ? `; ${primaryEntry.note}` : ''}).`
    );
  }

  for (const item of pollutantDetails) {
    if (item.id === drivingPollutant) continue;
    if (item.value !== null && item.value >= item.elevatedThreshold) {
      reasons.push(
        `Additional elevated pollutant: ${item.label} at ${item.formatted} (secondary to primary driver, not summed into score${item.note ? `; ${item.note}` : ''}).`
      );
    }
  }

  // Only penalize low wind when baseline pollution is already elevated (>80) so clean calm air stays GO
  if (wind !== null && wind < 5 && baseScore > 80) {
    modifier += 10;
    reasons.push(`Calm wind (${wind.toFixed(0)} km/h) slows pollutant dispersion.`);
  }

  if (input.trendDirection === 'worsening') {
    modifier += 10;
    reasons.push('Forecast indicates air quality is worsening over the next 6 hours.');
  }

  const effectiveScore = Math.round(baseScore + modifier);

  let outcome: DecisionOutcome;
  if (effectiveScore <= 75) {
    outcome = 'GO';
  } else if (effectiveScore <= 135) {
    outcome = 'CAUTION';
  } else if (effectiveScore <= 215) {
    outcome = 'MODIFY';
  } else {
    outcome = 'POSTPONE';
  }

  const isEssentialTravel = input.activity === 'commute' || input.activity === 'school_college';
  const hasRoadsideNo2Concern = no2 !== null && no2 >= 60;

  let headline = '';
  let recommendation = '';

  if (outcome === 'GO') {
    headline = `Conditions support ${ACTIVITY_LABELS[input.activity].toLowerCase()}`;
    recommendation =
      'Current ambient pollution is within lower-risk ranges for your selected profile. Remain attentive to busy traffic corridors, as regional model data cannot detect hyperlocal roadside exhaust spikes.';
    adjustments.push('Prefer tree-lined or lower-traffic streets when walking or cycling.');
  } else if (outcome === 'CAUTION') {
    headline = `Proceed with caution for ${ACTIVITY_LABELS[input.activity].toLowerCase()}`;
    recommendation =
      'Moderate pollutant load detected. Most people can continue, but pay attention to throat or breathing discomfort and avoid prolonged stays near heavy traffic.';
    adjustments.push('Reduce peak exertion slightly or include short indoor breaks.');
    if (input.activity === 'commute') {
      adjustments.push('Use vehicle recirculation mode in congested traffic.');
    }
  } else if (outcome === 'MODIFY') {
    headline = `Modify ${ACTIVITY_LABELS[input.activity].toLowerCase()} to lower exposure`;
    recommendation = isEssentialTravel
      ? 'Pollution is elevated for unmitigated outdoor exposure. If travel is essential, wear a well-fitted N95/FFP2 mask outdoors and minimize waiting time near busy roads.'
      : 'Particulate or gas levels are high enough to warrant cutting duration or intensity, moving indoors, or shifting to a cleaner forecast window.';
    if (!isEssentialTravel) {
      adjustments.push('Shorten duration to under 30 minutes or switch to indoor exercise.');
      adjustments.push('Check the Forecast tab for a lower-AQI window later today or tomorrow.');
    } else {
      adjustments.push('Wear a snug N95/FFP2 respirator during outdoor stretches.');
      adjustments.push('Prefer enclosed transit over open two-wheeler or roadside walking.');
    }
  } else {
    headline = isEssentialTravel
      ? `High exposure risk during ${ACTIVITY_LABELS[input.activity].toLowerCase()}`
      : `Postpone outdoor ${ACTIVITY_LABELS[input.activity].toLowerCase()}`;
    recommendation = isEssentialTravel
      ? 'Air quality is poor to severe. Avoid unnecessary outdoor waiting, wear a fitted N95/FFP2 mask if you must travel, and keep indoor spaces filtered.'
      : 'High pollutant concentration combined with your activity parameters creates an unfavorable respiratory load. Reschedule outdoors or move the session indoors.';
    adjustments.push(
      isEssentialTravel
        ? 'Minimize outdoor transit time and use N95/FFP2 protection.'
        : 'Move this activity indoors or reschedule to the lowest-AQI forecast window.'
    );
    adjustments.push('Keep windows closed if indoor air filtration is available.');
  }

  // Apply activity-appropriate outdoor NO2 corridor guidance across all outdoor activities
  if (hasRoadsideNo2Concern) {
    if (input.activity === 'commute' || input.activity === 'school_college') {
      adjustments.push('Avoid idling or waiting directly kerbside where NO2 exhaust concentrations peak.');
    } else if (input.activity === 'walking' || input.activity === 'running' || input.activity === 'cycling') {
      adjustments.push('Route at least 1–2 streets away from busy arterial roads to reduce roadside NO2 exposure.');
    } else if (input.activity === 'outdoor_work' || input.activity === 'outdoor_sports') {
      adjustments.push('Take breaks away from traffic corridors or idling machinery while NO2 is elevated.');
    }
  }

  const resolvedContext =
    input.evaluationContext ??
    (input.dataType === 'forecast' ? 'hourly_forecast' : 'current');

  let confidenceNote =
    input.dataType === 'measured'
      ? 'Based on monitoring-station measurements using a conservative product risk heuristic (not a medical diagnosis).'
      : input.dataType === 'forecast'
        ? resolvedContext === 'window_forecast'
          ? 'Based on multi-hour regional atmospheric forecast data (~10–40 km grid) using worst-hour block exposure and a conservative product risk heuristic—not an official 24h station average or validated medical model.'
          : 'Based on hourly regional atmospheric forecast data (~10–40 km grid) using a conservative product risk heuristic—not an official 24h station average or validated medical model; hyperlocal traffic or dust may be higher.'
        : 'Based on 1-hour regional atmospheric model data (~10–40 km grid) using a conservative product risk heuristic—not an official 24h station average or validated medical model; hyperlocal traffic or dust may be higher.';

  if (input.freshness === 'stale' || input.freshness === 'unknown') {
    confidenceNote = `Data freshness is ${input.freshness}. Re-check latest readings before acting.`;
  }

  const timeHorizonPrefix =
    input.dataType === 'measured'
      ? 'Measured ambient'
      : input.dataType === 'forecast'
        ? resolvedContext === 'window_forecast'
          ? 'Forecast peak 1-hour ambient'
          : 'Forecast 1-hour ambient'
        : 'Current 1-hour ambient';

  const defaultReason =
    drivingPollutant === 'pm2_5' && pm25 !== null
      ? `${timeHorizonPrefix} PM2.5 concentration is ${pm25.toFixed(1)} µg/m³.`
      : drivingPollutant === 'pm10' && pm10 !== null
        ? `${timeHorizonPrefix} PM10 concentration is ${pm10.toFixed(0)} µg/m³.`
        : drivingPollutant === 'o3' && o3 !== null
          ? `${timeHorizonPrefix} O3 concentration is ${o3.toFixed(0)} µg/m³.`
          : drivingPollutant === 'no2' && no2 !== null
            ? `${timeHorizonPrefix} NO2 concentration is ${no2.toFixed(0)} µg/m³.`
            : drivingPollutant === 'so2' && so2 !== null
              ? `${timeHorizonPrefix} SO2 concentration is ${so2.toFixed(0)} µg/m³.`
              : drivingPollutant === 'co' && co !== null
                ? `${timeHorizonPrefix} CO concentration is ${co.toFixed(1)} mg/m³.`
                : 'Assessed from available ambient pollutant and atmospheric conditions.';

  return {
    outcome,
    headline,
    recommendation,
    reasons: reasons.length > 0 ? reasons : [defaultReason],
    adjustments,
    confidenceNote,
    effectiveScore,
  };
}
