import type { HourlyAirQualityPoint, NormalizedAirQualityData } from '../../types/airQuality';
import type { SensitivityGroup } from '../../types/decision';
import type { ActivityEvaluation, BetterWindowSuggestion, PlannedActivity } from '../../types/planner';
import { evaluateActivityDecision } from '../decision/decisionEngine';

export function getHourFromIso(localIso: string): number | null {
  const m = /T(\d{2}):/.exec(localIso);
  return m ? Number(m[1]) : null;
}

export function getDateKeyFromIso(localIso: string): string {
  return localIso.slice(0, 10);
}

/**
 * Resolves [todayKey, tomorrowKey, ...] consistently in the target city's timezone,
 * including late-night (23:xx) boundary cases where the first future slot is 00:00 tomorrow.
 */
export function resolvePlannerDateKeys(hourly: HourlyAirQualityPoint[]): string[] {
  if (hourly.length === 0) return [];
  const futurePoints = hourly.filter((p) => p.isFuture);
  const pastPoints = hourly.filter((p) => !p.isFuture);

  if (futurePoints.length === 0) {
    return Array.from(new Set(hourly.map((p) => getDateKeyFromIso(p.time))));
  }

  const futureDates = Array.from(new Set(futurePoints.map((p) => getDateKeyFromIso(p.time))));
  const firstFuture = futurePoints[0];
  const lastPast = pastPoints[pastPoints.length - 1];

  if (lastPast && getHourFromIso(firstFuture.time) === 0) {
    const lastPastDate = getDateKeyFromIso(lastPast.time);
    const firstFutureDate = getDateKeyFromIso(firstFuture.time);
    if (lastPastDate !== firstFutureDate && getHourFromIso(lastPast.time) === 23) {
      return [lastPastDate, ...futureDates];
    }
  }

  return futureDates;
}

/**
 * Matches a planned activity against real hourly forecast points for today (dayOffset 0) or tomorrow (dayOffset 1).
 */
export function evaluatePlannedActivity(
  activity: PlannedActivity,
  data: NormalizedAirQualityData | null,
  sensitivity: SensitivityGroup
): ActivityEvaluation {
  if (!data || data.hourly.length === 0) {
    const fallbackDecision = evaluateActivityDecision({
      aqiValue: null,
      aqiStandard: 'US_AQI',
      pm25: null,
      pm10: null,
      no2: null,
      o3: null,
      dominantPollutant: null,
      freshness: 'unknown',
      dataType: 'forecast',
      activity: activity.activityType,
      intensity: activity.intensity,
      durationMinutes: activity.durationMinutes,
      sensitivity,
      windSpeedKmh: null,
      trendDirection: 'insufficient',
    });

    return {
      activity,
      sensitivity,
      matchedHoursCount: 0,
      projectedAvgAqi: null,
      projectedPeakAqi: null,
      projectedAvgPm25: null,
      decision: fallbackDecision,
      betterWindow: null,
      forecastAvailable: false,
    };
  }

  const futureOrCurrent = data.hourly.filter((p) => p.isFuture);
  const distinctDates = resolvePlannerDateKeys(data.hourly);
  const targetDateKey = distinctDates[activity.dayOffset] ?? distinctDates[0];

  const hoursNeeded = Math.max(1, Math.ceil(activity.durationMinutes / 60));
  const endHour = Math.min(23, activity.startHour + hoursNeeded - 1);

  const matched = data.hourly.filter((pt) => {
    if (getDateKeyFromIso(pt.time) !== targetDateKey) return false;
    const hr = getHourFromIso(pt.time);
    return hr !== null && hr >= activity.startHour && hr <= endHour;
  });

  if (matched.length === 0) {
    const fallback = evaluateActivityDecision({
      aqiValue: null,
      aqiStandard: 'US_AQI',
      pm25: null,
      pm10: null,
      no2: null,
      o3: null,
      dominantPollutant: null,
      freshness: data.provenance.freshness,
      dataType: 'forecast',
      activity: activity.activityType,
      intensity: activity.intensity,
      durationMinutes: activity.durationMinutes,
      sensitivity,
      windSpeedKmh: null,
      trendDirection: data.trend.direction,
    });
    return {
      activity,
      sensitivity,
      matchedHoursCount: 0,
      projectedAvgAqi: null,
      projectedPeakAqi: null,
      projectedAvgPm25: null,
      decision: fallback,
      betterWindow: null,
      forecastAvailable: false,
    };
  }

  const avg = (vals: Array<number | null>): number | null => {
    const valid = vals.filter((v): v is number => v !== null);
    if (valid.length === 0) return null;
    return Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10;
  };

  const validAqis = matched.map((p) => p.usAqi).filter((v): v is number => v !== null);
  const projectedAvgAqi = validAqis.length > 0 ? Math.round(validAqis.reduce((a, b) => a + b, 0) / validAqis.length) : null;
  const projectedPeakAqi = validAqis.length > 0 ? Math.round(Math.max(...validAqis)) : null;
  const projectedAvgPm25 = avg(matched.map((p) => p.pm2_5));

  const decision = evaluateActivityDecision({
    aqiValue: projectedPeakAqi ?? projectedAvgAqi,
    aqiStandard: 'US_AQI',
    pm25: projectedAvgPm25,
    pm10: avg(matched.map((p) => p.pm10)),
    no2: avg(matched.map((p) => p.no2)),
    o3: avg(matched.map((p) => p.o3)),
    dominantPollutant: data.dominantPollutant,
    freshness: data.provenance.freshness,
    dataType: 'forecast',
    activity: activity.activityType,
    intensity: activity.intensity,
    durationMinutes: activity.durationMinutes,
    sensitivity,
    windSpeedKmh: avg(matched.map((p) => p.windSpeedKmh)),
    trendDirection: data.trend.direction,
  });

  // Search for a genuinely better upcoming forecast window if current choice is CAUTION/MODIFY/POSTPONE
  let betterWindow: BetterWindowSuggestion | null = null;
  if (decision.outcome !== 'GO') {
    betterWindow = findCleanerForecastWindow(
      activity,
      futureOrCurrent,
      distinctDates,
      sensitivity,
      projectedPeakAqi ?? projectedAvgAqi
    );
  }

  return {
    activity,
    sensitivity,
    matchedHoursCount: matched.length,
    projectedAvgAqi,
    projectedPeakAqi,
    projectedAvgPm25,
    decision,
    betterWindow,
    forecastAvailable: true,
  };
}

function findCleanerForecastWindow(
  activity: PlannedActivity,
  futurePoints: HourlyAirQualityPoint[],
  distinctDates: string[],
  sensitivity: SensitivityGroup,
  currentWindowAqi: number | null
): BetterWindowSuggestion | null {
  if (futurePoints.length === 0 || currentWindowAqi === null) return null;

  let bestPoint: HourlyAirQualityPoint | null = null;
  for (const pt of futurePoints.slice(0, 36)) {
    const hr = getHourFromIso(pt.time);
    // Prefer reasonable waking hours 6 AM - 9 PM
    if (hr === null || hr < 6 || hr > 21) continue;
    if (pt.usAqi === null) continue;
    if (!bestPoint || pt.usAqi < (bestPoint.usAqi ?? Infinity)) {
      bestPoint = pt;
    }
  }

  if (!bestPoint || bestPoint.usAqi === null) return null;
  // Only suggest if meaningfully cleaner (at least 15 points lower or crosses into a cleaner tier)
  if (bestPoint.usAqi >= currentWindowAqi - 12) return null;

  const bestHr = getHourFromIso(bestPoint.time) ?? 7;
  const dateKey = getDateKeyFromIso(bestPoint.time);
  const dayOffset: 0 | 1 = dateKey === distinctDates[0] ? 0 : 1;

  const altDecision = evaluateActivityDecision({
    aqiValue: bestPoint.usAqi,
    aqiStandard: 'US_AQI',
    pm25: bestPoint.pm2_5,
    pm10: bestPoint.pm10,
    no2: bestPoint.no2,
    o3: bestPoint.o3,
    dominantPollutant: null,
    freshness: 'fresh',
    dataType: 'forecast',
    activity: activity.activityType,
    intensity: activity.intensity,
    durationMinutes: activity.durationMinutes,
    sensitivity,
    windSpeedKmh: bestPoint.windSpeedKmh,
    trendDirection: 'steady',
  });

  return {
    dayOffset,
    startHour: bestHr,
    timeLabel: `${bestPoint.hourLabel} (${bestPoint.dateLabel})`,
    projectedAqi: Math.round(bestPoint.usAqi),
    projectedPm25: bestPoint.pm2_5 !== null ? Math.round(bestPoint.pm2_5 * 10) / 10 : null,
    outcome: altDecision.outcome,
  };
}
