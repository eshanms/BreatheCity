import type { ActivityType, DecisionInput, DecisionOutcome, DecisionResult, SensitivityGroup } from '../../types/decision';
import type { AqiStandard } from '../../types/airQuality';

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

/**
 * Normalizes different AQI standards onto a unified 0–500 risk reference score
 * solely for deterministic behavioral decision thresholds (not displayed as an AQI).
 */
function toUnifiedRiskScore(aqi: number | null, standard: AqiStandard, pm25: number | null): number | null {
  if (aqi !== null && Number.isFinite(aqi)) {
    if (standard === 'EU_EAQI') {
      // Map EU EAQI (0..100+) onto comparable 0..350 risk scale
      if (aqi <= 20) return aqi * 2.5;
      if (aqi <= 40) return 50 + (aqi - 20) * 2.5;
      if (aqi <= 60) return 100 + (aqi - 40) * 2.5;
      if (aqi <= 80) return 150 + (aqi - 60) * 2.5;
      if (aqi <= 100) return 200 + (aqi - 80) * 5;
      return Math.min(500, 300 + (aqi - 100) * 4);
    }
    return aqi;
  }

  // Fallback to PM2.5 concentration if AQI index is missing
  if (pm25 !== null && Number.isFinite(pm25)) {
    if (pm25 <= 12) return 40;
    if (pm25 <= 35) return 85;
    if (pm25 <= 55) return 135;
    if (pm25 <= 150) return 190;
    if (pm25 <= 250) return 275;
    return 350;
  }

  return null;
}

/**
 * Pure deterministic decision engine.
 * Evaluates activity risk from pollutant levels, sensitivity, intensity, duration, and weather.
 * Never treats AQI as a guarantee of safety.
 */
export function evaluateActivityDecision(input: DecisionInput): DecisionResult {
  const baseScore = toUnifiedRiskScore(input.aqiValue, input.aqiStandard, input.pm25);

  if (baseScore === null) {
    return {
      outcome: 'CAUTION',
      headline: 'Insufficient air data for a definitive clearance',
      recommendation:
        'Air quality readings are currently incomplete. Check local conditions visually and prefer shorter, lower-intensity outdoor exposure until refreshed data arrives.',
      reasons: ['Primary AQI and PM2.5 inputs are missing from the current response.'],
      adjustments: ['Refresh the feed or switch to an adjacent city station/grid point.'],
      confidenceNote: 'Low confidence due to missing pollutant data.',
      effectiveScore: null,
    };
  }

  const reasons: string[] = [];
  const adjustments: string[] = [];

  // Calculate deterministic risk modifiers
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
    reasons.push('Vigorous breathing rate increases inhaled particulate dose substantially.');
  } else if (input.intensity === 'moderate') {
    modifier += 12;
  }

  if (input.durationMinutes >= 90) {
    modifier += 20;
    reasons.push(`Extended exposure duration (${input.durationMinutes} min) increases cumulative dose.`);
  } else if (input.durationMinutes >= 45) {
    modifier += 8;
  }

  if (input.pm25 !== null && input.pm25 >= 60) {
    reasons.push(`Fine particulate matter (PM2.5) is elevated at ${input.pm25.toFixed(1)} µg/m³.`);
  }
  if (input.no2 !== null && input.no2 >= 80 && (input.activity === 'commute' || input.activity === 'cycling')) {
    modifier += 12;
    reasons.push(`Elevated NO2 (${input.no2.toFixed(0)} µg/m³) increases roadside corridor exposure.`);
  }
  if (input.o3 !== null && input.o3 >= 100 && input.intensity !== 'low') {
    modifier += 12;
    reasons.push(`Elevated ground-level ozone (${input.o3.toFixed(0)} µg/m³) can irritate airways during exertion.`);
  }

  if (input.windSpeedKmh !== null && input.windSpeedKmh < 5 && baseScore > 80) {
    modifier += 10;
    reasons.push(`Calm wind (${input.windSpeedKmh.toFixed(0)} km/h) slows pollutant dispersion.`);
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

  // Essential activities like commute or school_college should emphasize protection rather than unconditional cancellation unless extreme
  const isEssentialTravel = input.activity === 'commute' || input.activity === 'school_college';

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

  let confidenceNote =
    input.dataType === 'measured'
      ? 'Based on monitoring-station measurements.'
      : 'Based on regional atmospheric model data (~10–40 km grid); hyperlocal traffic or construction dust may be higher.';

  if (input.freshness === 'stale' || input.freshness === 'unknown') {
    confidenceNote = `Data freshness is ${input.freshness}. Re-check latest readings before acting.`;
  }

  return {
    outcome,
    headline,
    recommendation,
    reasons: reasons.length > 0 ? reasons : [`Current ${input.aqiStandard.replace('_', ' ')} reading is ${input.aqiValue ?? 'N/A'}.`],
    adjustments,
    confidenceNote,
    effectiveScore,
  };
}
