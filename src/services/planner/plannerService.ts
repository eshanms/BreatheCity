import type { HourlyAirQualityPoint, NormalizedAirQualityData } from '../../types/airQuality';
import type { SensitivityGroup } from '../../types/decision';
import type {
  ActivityEvaluation,
  BetterWindowSuggestion,
  PlannedActivity,
  PlannerDayOffset,
  PlannerUnavailableReason,
} from '../../types/planner';
import { evaluateActivityDecision } from '../decision/decisionEngine';

export function getHourFromIso(localIso: string): number | null {
  const m = /T(\d{2}):/.exec(localIso);
  return m ? Number(m[1]) : null;
}

export function getDateKeyFromIso(localIso: string): string {
  return localIso.slice(0, 10);
}

/**
 * Resolves [todayKey, tomorrowKey, day2Key, ...] consistently in the target city's timezone,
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
 * Returns sorted remaining future hours (0..23) available for a given city-local YYYY-MM-DD date key.
 */
export function getRemainingFutureHoursForDate(
  hourly: HourlyAirQualityPoint[],
  dateKey: string | undefined
): number[] {
  if (!dateKey || hourly.length === 0) return [];
  const hours = new Set<number>();
  for (const pt of hourly) {
    if (!pt.isFuture) continue;
    if (getDateKeyFromIso(pt.time) !== dateKey) continue;
    const hr = getHourFromIso(pt.time);
    if (hr !== null) {
      hours.add(hr);
    }
  }
  return Array.from(hours).sort((a, b) => a - b);
}

function buildUnavailableFallbackEvaluation(
  activity: PlannedActivity,
  data: NormalizedAirQualityData | null,
  sensitivity: SensitivityGroup,
  reason: PlannerUnavailableReason
): ActivityEvaluation {
  const baseDecision = evaluateActivityDecision({
    aqiValue: null,
    aqiStandard: 'US_AQI',
    pm25: null,
    pm10: null,
    no2: null,
    o3: null,
    so2: null,
    co: null,
    dominantPollutant: null,
    freshness: data?.provenance.freshness ?? 'unknown',
    dataType: 'forecast',
    activity: activity.activityType,
    intensity: activity.intensity,
    durationMinutes: activity.durationMinutes,
    sensitivity,
    windSpeedKmh: null,
    trendDirection: data?.trend.direction ?? 'insufficient',
  });

  const cityName = data?.location.name ?? 'the selected city';
  let decision = baseDecision;

  if (reason === 'no_future_today') {
    decision = {
      ...baseDecision,
      headline: 'No remaining forecast windows today',
      recommendation: `All daytime activity hours for today have already passed in ${cityName}'s local time. Switch this activity to Tomorrow or check the Forecast tab to plan ahead.`,
      reasons: [`No remaining future hours exist for today in ${cityName}'s local timezone.`],
      adjustments: ['Reschedule this window to Tomorrow or choose an earlier start tomorrow.'],
    };
  } else if (reason === 'passed_today') {
    decision = {
      ...baseDecision,
      headline: 'Selected time window has already passed today',
      recommendation: `That hour has already elapsed in ${cityName}'s local time. Pick a remaining hour later today or move the activity to Tomorrow.`,
      reasons: ['Past hours are excluded from forecast evaluation to avoid mixing historical readings with upcoming plans.'],
      adjustments: ['Choose an upcoming hour today or shift this activity to Tomorrow.'],
    };
  }

  return {
    activity,
    sensitivity,
    matchedHoursCount: 0,
    projectedAvgAqi: null,
    projectedPeakAqi: null,
    projectedAvgPm25: null,
    decision,
    betterWindow: null,
    forecastAvailable: false,
    unavailableReason: reason,
  };
}

interface BlockEvaluationResult {
  decision: ReturnType<typeof evaluateActivityDecision>;
  projectedAvgAqi: number | null;
  projectedPeakAqi: number | null;
  projectedAvgPm25: number | null;
  projectedPeakPm25: number | null;
  hasMissingHours: boolean;
}

const OUTCOME_RANK: Record<string, number> = {
  GO: 1,
  CAUTION: 2,
  MODIFY: 3,
  POSTPONE: 4,
};

/**
 * Evaluates every hourly point in a contiguous activity window using worst-hour multi-pollutant
 * risk rather than block averages, appends any non-driving elevated pollutant spikes observed in
 * sibling hours, and flags incomplete coverage when matched hours fall short of `expectedHoursCount`.
 */
function evaluateContiguousBlock(
  matched: HourlyAirQualityPoint[],
  expectedHoursCount: number,
  activity: PlannedActivity,
  sensitivity: SensitivityGroup,
  freshness: NormalizedAirQualityData['provenance']['freshness'] | 'fresh',
  trendDirection: NormalizedAirQualityData['trend']['direction'],
  dominantPollutantFallback: NormalizedAirQualityData['dominantPollutant']
): BlockEvaluationResult {
  const isMultiHour = expectedHoursCount > 1 || matched.length > 1;
  const evaluationContext = isMultiHour ? 'window_forecast' : 'hourly_forecast';

  const hourlyDecisions = matched.map((pt) => ({
    point: pt,
    decision: evaluateActivityDecision({
      aqiValue: pt.usAqi,
      aqiStandard: 'US_AQI',
      pm25: pt.pm2_5,
      pm10: pt.pm10,
      no2: pt.no2,
      o3: pt.o3,
      so2: pt.so2,
      co: pt.co,
      dominantPollutant: dominantPollutantFallback,
      freshness,
      dataType: 'forecast',
      evaluationContext,
      activity: activity.activityType,
      intensity: activity.intensity,
      durationMinutes: activity.durationMinutes,
      sensitivity,
      windSpeedKmh: pt.windSpeedKmh,
      trendDirection,
    }),
  }));

  // Choose the highest-risk hour across the block so averages never hide a severe hourly spike,
  // while keeping durationMinutes applied once for the activity rather than summed across hours.
  const validScored = hourlyDecisions.filter((item) => item.decision.effectiveScore !== null);
  let worst = hourlyDecisions[0];
  if (validScored.length > 0) {
    worst = validScored.reduce((acc, cur) => {
      const accScore = acc.decision.effectiveScore ?? -1;
      const curScore = cur.decision.effectiveScore ?? -1;
      if (curScore !== accScore) {
        return curScore > accScore ? cur : acc;
      }
      return (OUTCOME_RANK[cur.decision.outcome] ?? 0) > (OUTCOME_RANK[acc.decision.outcome] ?? 0)
        ? cur
        : acc;
    });
  }

  const validAqis = matched.map((p) => p.usAqi).filter((v): v is number => v !== null);
  const projectedAvgAqi =
    validAqis.length > 0
      ? Math.round(validAqis.reduce((a, b) => a + b, 0) / validAqis.length)
      : null;
  const projectedPeakAqi = validAqis.length > 0 ? Math.round(Math.max(...validAqis)) : null;

  const validPm25 = matched.map((p) => p.pm2_5).filter((v): v is number => v !== null);
  const projectedAvgPm25 =
    validPm25.length > 0
      ? Math.round((validPm25.reduce((a, b) => a + b, 0) / validPm25.length) * 10) / 10
      : null;
  const projectedPeakPm25 =
    validPm25.length > 0 ? Math.round(Math.max(...validPm25) * 10) / 10 : null;

  const hasMissingHours =
    matched.length < expectedHoursCount ||
    hourlyDecisions.some((item) => item.decision.effectiveScore === null);

  let finalDecision = worst.decision;

  // Surface elevated non-driving peaks from sibling hours in multi-hour blocks + missing coverage warning
  if (isMultiHour && validScored.length > 0) {
    const reasonSet = new Set(finalDecision.reasons);
    const extraNotes: string[] = [];
    const maxOf = (picker: (p: HourlyAirQualityPoint) => number | null): number | null => {
      const vals = matched.map(picker).filter((v): v is number => v !== null);
      return vals.length > 0 ? Math.max(...vals) : null;
    };

    const peakPm25 = maxOf((p) => p.pm2_5);
    const peakPm10 = maxOf((p) => p.pm10);
    const peakO3 = maxOf((p) => p.o3);
    const peakNo2 = maxOf((p) => p.no2);
    const peakSo2 = maxOf((p) => p.so2);
    const peakCo = maxOf((p) => p.co);

    if (peakPm25 !== null && peakPm25 >= 35.5 && !Array.from(reasonSet).some((r) => /PM2\.5/i.test(r))) {
      extraNotes.push(`Block peak 1-hour PM2.5 reaches ${peakPm25.toFixed(1)} µg/m³ during this window.`);
    }
    if (peakPm10 !== null && peakPm10 >= 100 && !Array.from(reasonSet).some((r) => /PM10/i.test(r))) {
      extraNotes.push(`Block peak 1-hour PM10 reaches ${peakPm10.toFixed(0)} µg/m³ during this window.`);
    }
    if (peakO3 !== null && peakO3 >= 100 && !Array.from(reasonSet).some((r) => /\bO3\b/i.test(r))) {
      extraNotes.push(`Block peak 1-hour O3 reaches ${peakO3.toFixed(0)} µg/m³ during this window.`);
    }
    if (peakNo2 !== null && peakNo2 >= 60 && !Array.from(reasonSet).some((r) => /NO2/i.test(r))) {
      extraNotes.push(`Block peak 1-hour NO2 reaches ${peakNo2.toFixed(0)} µg/m³ during this window.`);
    }
    if (peakSo2 !== null && peakSo2 >= 80 && !Array.from(reasonSet).some((r) => /SO2/i.test(r))) {
      extraNotes.push(`Block peak 1-hour SO2 reaches ${peakSo2.toFixed(0)} µg/m³ during this window.`);
    }
    if (peakCo !== null && peakCo >= 4.0 && !Array.from(reasonSet).some((r) => /\bCO\b/i.test(r))) {
      extraNotes.push(`Block peak 1-hour CO reaches ${peakCo.toFixed(1)} mg/m³ during this window.`);
    }
    if (hasMissingHours) {
      extraNotes.push('One or more hours in this multi-hour block lack complete forecast data.');
    }

    if (extraNotes.length > 0) {
      finalDecision = {
        ...finalDecision,
        reasons: [...finalDecision.reasons, ...extraNotes],
        confidenceNote: hasMissingHours
          ? `${finalDecision.confidenceNote} Some hourly slots in the block are missing.`
          : finalDecision.confidenceNote,
      };
    }
  }

  return {
    decision: finalDecision,
    projectedAvgAqi,
    projectedPeakAqi,
    projectedAvgPm25,
    projectedPeakPm25,
    hasMissingHours,
  };
}

/**
 * Matches a planned activity strictly against upcoming hourly forecast points for Today (0), Tomorrow (1), or Day +2 (2).
 * Evaluates the full contiguous activity block using worst-hour multi-pollutant exposure (never hiding spikes via averages).
 */
export function evaluatePlannedActivity(
  activity: PlannedActivity,
  data: NormalizedAirQualityData | null,
  sensitivity: SensitivityGroup
): ActivityEvaluation {
  if (!data || data.hourly.length === 0) {
    return buildUnavailableFallbackEvaluation(activity, data, sensitivity, 'no_feed');
  }

  const futureOrCurrent = data.hourly.filter((p) => p.isFuture);
  const distinctDates = resolvePlannerDateKeys(data.hourly);
  const targetDateKey = distinctDates[activity.dayOffset];

  if (!targetDateKey) {
    return buildUnavailableFallbackEvaluation(activity, data, sensitivity, 'no_day_data');
  }

  const hoursNeeded = Math.max(1, Math.ceil(activity.durationMinutes / 60));
  const endHour = Math.min(23, activity.startHour + hoursNeeded - 1);
  const expectedHoursCount = Math.max(1, endHour - activity.startHour + 1);

  const matched = futureOrCurrent.filter((pt) => {
    if (getDateKeyFromIso(pt.time) !== targetDateKey) return false;
    const hr = getHourFromIso(pt.time);
    return hr !== null && hr >= activity.startHour && hr <= endHour;
  });

  if (matched.length === 0) {
    if (activity.dayOffset === 0) {
      const remainingToday = getRemainingFutureHoursForDate(data.hourly, targetDateKey);
      if (remainingToday.length === 0) {
        return buildUnavailableFallbackEvaluation(activity, data, sensitivity, 'no_future_today');
      }
      const hadPastHourForWindow = data.hourly.some((pt) => {
        if (pt.isFuture) return false;
        if (getDateKeyFromIso(pt.time) !== targetDateKey) return false;
        const hr = getHourFromIso(pt.time);
        return hr !== null && hr >= activity.startHour && hr <= endHour;
      });
      if (hadPastHourForWindow || activity.startHour < remainingToday[0]) {
        return buildUnavailableFallbackEvaluation(activity, data, sensitivity, 'passed_today');
      }
    }
    return buildUnavailableFallbackEvaluation(activity, data, sensitivity, 'no_day_data');
  }

  const blockEval = evaluateContiguousBlock(
    matched,
    expectedHoursCount,
    activity,
    sensitivity,
    data.provenance.freshness,
    data.trend.direction,
    data.dominantPollutant
  );

  // Search for a genuinely lower-risk contiguous forecast block if current choice is CAUTION/MODIFY/POSTPONE
  let betterWindow: BetterWindowSuggestion | null = null;
  if (blockEval.decision.outcome !== 'GO') {
    betterWindow = findCleanerForecastWindow(
      activity,
      futureOrCurrent,
      distinctDates,
      sensitivity,
      blockEval.decision.effectiveScore,
      blockEval.decision.outcome
    );
  }

  return {
    activity,
    sensitivity,
    matchedHoursCount: matched.length,
    projectedAvgAqi: blockEval.projectedAvgAqi,
    projectedPeakAqi: blockEval.projectedPeakAqi,
    projectedAvgPm25: blockEval.projectedAvgPm25,
    decision: blockEval.decision,
    betterWindow,
    forecastAvailable: true,
  };
}

/**
 * Searches Today (offset 0), Tomorrow (1), and Day +2 (2) for a genuinely cleaner contiguous forecast
 * window starting within practical daytime/evening hours (06:00–21:00 local).
 * Rejects incomplete blocks, POSTPONE-tier blocks, and marginal improvements (<15 risk points without
 * an outcome tier improvement) so suggestions do not recommend trivial or unsafe reschedules.
 */
function findCleanerForecastWindow(
  activity: PlannedActivity,
  futurePoints: HourlyAirQualityPoint[],
  distinctDates: string[],
  sensitivity: SensitivityGroup,
  currentEffectiveScore: number | null,
  currentOutcome: BetterWindowSuggestion['outcome']
): BetterWindowSuggestion | null {
  if (futurePoints.length === 0 || currentEffectiveScore === null) return null;

  const hoursNeeded = Math.max(1, Math.ceil(activity.durationMinutes / 60));

  // Index future points by dateKey -> hour -> point
  const grid = new Map<string, Map<number, HourlyAirQualityPoint>>();
  for (const pt of futurePoints) {
    const dateKey = getDateKeyFromIso(pt.time);
    const offset = distinctDates.indexOf(dateKey);
    if (offset < 0 || offset > 2) continue;
    const hr = getHourFromIso(pt.time);
    if (hr === null) continue;
    if (!grid.has(dateKey)) grid.set(dateKey, new Map());
    grid.get(dateKey)!.set(hr, pt);
  }

  interface CandidateWindow {
    dayOffset: PlannerDayOffset;
    startHour: number;
    firstPoint: HourlyAirQualityPoint;
    effectiveScore: number;
    peakUsAqi: number | null;
    avgPm25: number | null;
    outcome: BetterWindowSuggestion['outcome'];
  }

  let bestCandidate: CandidateWindow | null = null;

  for (let offset = 0; offset <= 2; offset++) {
    const dateKey = distinctDates[offset];
    if (!dateKey) continue;
    const dayMap = grid.get(dateKey);
    if (!dayMap) continue;

    // Limit recommendations to practical daytime/evening start hours (06:00–21:00)
    for (let hr = 6; hr <= 21; hr++) {
      // Skip the user's already-selected slot
      if (offset === activity.dayOffset && hr === activity.startHour) continue;
      // Ensure full contiguous duration fits within the day's hours (up to 23:xx)
      if (hr + hoursNeeded - 1 > 23) continue;

      const blockPoints: HourlyAirQualityPoint[] = [];
      let contiguousValid = true;
      for (let h = hr; h < hr + hoursNeeded; h++) {
        const pt = dayMap.get(h);
        if (!pt) {
          contiguousValid = false;
          break;
        }
        blockPoints.push(pt);
      }
      if (!contiguousValid) continue;

      const candidateEval = evaluateContiguousBlock(
        blockPoints,
        hoursNeeded,
        { ...activity, dayOffset: offset as PlannerDayOffset, startHour: hr },
        sensitivity,
        'fresh',
        'steady',
        null
      );

      // Reject incomplete or missing-data candidate blocks and unsafe POSTPONE blocks
      if (
        candidateEval.hasMissingHours ||
        candidateEval.decision.effectiveScore === null ||
        candidateEval.decision.outcome === 'POSTPONE'
      ) {
        continue;
      }

      const candidateScore = candidateEval.decision.effectiveScore;
      const outcomeImproved =
        (OUTCOME_RANK[candidateEval.decision.outcome] ?? 99) <
        (OUTCOME_RANK[currentOutcome] ?? 0);

      // Must be meaningfully lower multi-pollutant risk (at least 15 points lower, or strict outcome tier improvement with lower score)
      const isMeaningfullyCleaner =
        candidateScore <= currentEffectiveScore - 15 ||
        (outcomeImproved && candidateScore < currentEffectiveScore);
      if (!isMeaningfullyCleaner) continue;

      if (!bestCandidate) {
        bestCandidate = {
          dayOffset: offset as PlannerDayOffset,
          startHour: hr,
          firstPoint: blockPoints[0],
          effectiveScore: candidateScore,
          peakUsAqi: candidateEval.projectedPeakAqi,
          avgPm25: candidateEval.projectedAvgPm25,
          outcome: candidateEval.decision.outcome,
        };
      } else {
        const betterScore = candidateScore < bestCandidate.effectiveScore;
        const tiedScoreBetterUsAqi =
          candidateScore === bestCandidate.effectiveScore &&
          (candidateEval.projectedPeakAqi ?? Infinity) < (bestCandidate.peakUsAqi ?? Infinity);
        if (betterScore || tiedScoreBetterUsAqi) {
          bestCandidate = {
            dayOffset: offset as PlannerDayOffset,
            startHour: hr,
            firstPoint: blockPoints[0],
            effectiveScore: candidateScore,
            peakUsAqi: candidateEval.projectedPeakAqi,
            avgPm25: candidateEval.projectedAvgPm25,
            outcome: candidateEval.decision.outcome,
          };
        }
      }
    }
  }

  if (!bestCandidate) return null;

  return {
    dayOffset: bestCandidate.dayOffset,
    startHour: bestCandidate.startHour,
    timeLabel: `${bestCandidate.firstPoint.hourLabel} (${bestCandidate.firstPoint.dateLabel})`,
    projectedAqi: bestCandidate.peakUsAqi,
    projectedPm25: bestCandidate.avgPm25,
    outcome: bestCandidate.outcome,
  };
}
