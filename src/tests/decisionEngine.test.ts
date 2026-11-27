import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateActivityDecision } from '../services/decision/decisionEngine.ts';

test('decisionEngine produces deterministic GO, CAUTION, MODIFY, and POSTPONE outcomes', () => {
  const base = {
    aqiStandard: 'US_AQI' as const,
    pm10: null,
    no2: 20,
    o3: 30,
    dominantPollutant: 'pm2_5' as const,
    freshness: 'fresh' as const,
    dataType: 'modeled' as const,
    activity: 'walking' as const,
    intensity: 'low' as const,
    durationMinutes: 30,
    sensitivity: 'general' as const,
    windSpeedKmh: 14,
    trendDirection: 'steady' as const,
  };

  assert.equal(evaluateActivityDecision({ ...base, aqiValue: 35, pm25: 9 }).outcome, 'GO');
  assert.equal(evaluateActivityDecision({ ...base, aqiValue: 95, pm25: 33 }).outcome, 'CAUTION');
  assert.equal(evaluateActivityDecision({ ...base, aqiValue: 165, pm25: 80 }).outcome, 'MODIFY');
  assert.equal(evaluateActivityDecision({ ...base, aqiValue: 260, pm25: 190 }).outcome, 'POSTPONE');
});

test('sensitivity and vigorous exertion shift borderline conditions to stricter guidance', () => {
  const generalWalk = evaluateActivityDecision({
    aqiValue: 105,
    aqiStandard: 'US_AQI',
    pm25: 38,
    pm10: 65,
    no2: 35,
    o3: 45,
    dominantPollutant: 'pm2_5',
    freshness: 'fresh',
    dataType: 'modeled',
    activity: 'walking',
    intensity: 'low',
    durationMinutes: 30,
    sensitivity: 'general',
    windSpeedKmh: 10,
    trendDirection: 'steady',
  });

  const sensitiveRun = evaluateActivityDecision({
    aqiValue: 105,
    aqiStandard: 'US_AQI',
    pm25: 38,
    pm10: 65,
    no2: 35,
    o3: 45,
    dominantPollutant: 'pm2_5',
    freshness: 'fresh',
    dataType: 'modeled',
    activity: 'running',
    intensity: 'vigorous',
    durationMinutes: 60,
    sensitivity: 'sensitive',
    windSpeedKmh: 3,
    trendDirection: 'worsening',
  });

  assert.equal(generalWalk.outcome, 'CAUTION');
  assert.equal(sensitiveRun.outcome, 'MODIFY');
});

test('missing AQI and PM2.5 falls back safely to CAUTION with low confidence note', () => {
  const res = evaluateActivityDecision({
    aqiValue: null,
    aqiStandard: 'IN_NAQI',
    pm25: null,
    pm10: null,
    no2: null,
    o3: null,
    dominantPollutant: null,
    freshness: 'unknown',
    dataType: 'modeled',
    activity: 'cycling',
    intensity: 'moderate',
    durationMinutes: 45,
    sensitivity: 'general',
    windSpeedKmh: null,
    trendDirection: 'insufficient',
  });

  assert.equal(res.outcome, 'CAUTION');
  assert.equal(res.effectiveScore, null);
});

test('decisionEngine covers outdoor_work, commute, long duration >=90m, and severe air quality', () => {
  const base = {
    aqiStandard: 'IN_NAQI' as const,
    pm10: 280,
    no2: 95,
    o3: 110,
    dominantPollutant: 'pm2_5' as const,
    freshness: 'fresh' as const,
    dataType: 'modeled' as const,
    windSpeedKmh: 4,
    trendDirection: 'worsening' as const,
  };

  // Severe AQI: outdoor work -> POSTPONE
  const severeWork = evaluateActivityDecision({
    ...base,
    aqiValue: 420,
    pm25: 270,
    activity: 'outdoor_work',
    intensity: 'moderate',
    durationMinutes: 120,
    sensitivity: 'general',
  });
  assert.equal(severeWork.outcome, 'POSTPONE');

  // Essential commute in Poor AQI with elevated NO2 -> emphasizes N95 mask & enclosed transit
  const poorCommute = evaluateActivityDecision({
    ...base,
    aqiValue: 220,
    pm25: 95,
    activity: 'commute',
    intensity: 'low',
    durationMinutes: 45,
    sensitivity: 'general',
  });
  assert.equal(poorCommute.outcome, 'POSTPONE');
  assert.match(poorCommute.recommendation, /N95\/FFP2/i);

  // Extended 90-min moderate walking vs 20-min low walking in borderline conditions
  const shortWalk = evaluateActivityDecision({
    ...base,
    aqiValue: 70,
    pm25: 25,
    pm10: 55,
    no2: 20,
    o3: 30,
    windSpeedKmh: 12,
    trendDirection: 'steady',
    activity: 'walking',
    intensity: 'low',
    durationMinutes: 20,
    sensitivity: 'general',
  });
  const longSensitiveWalk = evaluateActivityDecision({
    ...base,
    aqiValue: 70,
    pm25: 25,
    pm10: 55,
    no2: 20,
    o3: 30,
    windSpeedKmh: 12,
    trendDirection: 'steady',
    activity: 'walking',
    intensity: 'moderate',
    durationMinutes: 90,
    sensitivity: 'children_elderly',
  });
  assert.equal(shortWalk.outcome, 'GO');
  assert.equal(longSensitiveWalk.outcome, 'CAUTION');
});

test('decisionEngine produces identical outcome, score, and reasons across IN_NAQI, US_AQI, and EU_EAQI for identical concentrations', () => {
  const shared = {
    pm25: 44,
    pm10: 78,
    no2: 42,
    o3: 55,
    so2: 12,
    co: 0.7,
    dominantPollutant: 'pm2_5' as const,
    freshness: 'fresh' as const,
    dataType: 'modeled' as const,
    activity: 'running' as const,
    intensity: 'moderate' as const,
    durationMinutes: 45,
    sensitivity: 'general' as const,
    windSpeedKmh: 9,
    trendDirection: 'steady' as const,
  };

  const inResult = evaluateActivityDecision({ ...shared, aqiStandard: 'IN_NAQI', aqiValue: 73 });
  const usResult = evaluateActivityDecision({ ...shared, aqiStandard: 'US_AQI', aqiValue: 122 });
  const euResult = evaluateActivityDecision({ ...shared, aqiStandard: 'EU_EAQI', aqiValue: 48 });

  assert.equal(inResult.outcome, usResult.outcome);
  assert.equal(usResult.outcome, euResult.outcome);
  assert.equal(inResult.effectiveScore, usResult.effectiveScore);
  assert.equal(usResult.effectiveScore, euResult.effectiveScore);
  assert.deepEqual(inResult.reasons, usResult.reasons);
  assert.deepEqual(usResult.reasons, euResult.reasons);
});

test('decisionEngine escalates for high O3/NO2 concentrations and normalizes fallback AQI when PM2.5 is missing', () => {
  const highO3 = evaluateActivityDecision({
    aqiValue: 80,
    aqiStandard: 'US_AQI',
    pm25: 15,
    pm10: 30,
    no2: 20,
    o3: 185,
    so2: 8,
    co: 0.5,
    dominantPollutant: 'o3',
    freshness: 'fresh',
    dataType: 'modeled',
    activity: 'cycling',
    intensity: 'vigorous',
    durationMinutes: 45,
    sensitivity: 'general',
    windSpeedKmh: 10,
    trendDirection: 'steady',
  });
  assert.equal(highO3.outcome, 'POSTPONE');

  // When all direct concentrations are missing, EU EAQI 50 and US AQI 125 map equivalently
  const euFallback = evaluateActivityDecision({
    aqiValue: 50,
    aqiStandard: 'EU_EAQI',
    pm25: null,
    pm10: null,
    no2: null,
    o3: null,
    so2: null,
    co: null,
    dominantPollutant: null,
    freshness: 'fresh',
    dataType: 'modeled',
    activity: 'walking',
    intensity: 'low',
    durationMinutes: 30,
    sensitivity: 'general',
    windSpeedKmh: 10,
    trendDirection: 'steady',
  });
  const usFallback = evaluateActivityDecision({
    aqiValue: 125,
    aqiStandard: 'US_AQI',
    pm25: null,
    pm10: null,
    no2: null,
    o3: null,
    so2: null,
    co: null,
    dominantPollutant: null,
    freshness: 'fresh',
    dataType: 'modeled',
    activity: 'walking',
    intensity: 'low',
    durationMinutes: 30,
    sensitivity: 'general',
    windSpeedKmh: 10,
    trendDirection: 'steady',
  });
  assert.equal(euFallback.effectiveScore, usFallback.effectiveScore);
  assert.equal(euFallback.outcome, usFallback.outcome);
});

test('clean PM2.5 never masks severe PM10 dust storms, SO2 industrial plumes, or elevated CO', () => {
  const cleanBase = {
    aqiValue: 48,
    aqiStandard: 'US_AQI' as const,
    pm25: 12,
    pm10: 25,
    no2: 15,
    o3: 35,
    so2: 8,
    co: 0.4,
    dominantPollutant: 'pm2_5' as const,
    freshness: 'fresh' as const,
    dataType: 'modeled' as const,
    activity: 'walking' as const,
    intensity: 'low' as const,
    durationMinutes: 30,
    sensitivity: 'general' as const,
    windSpeedKmh: 12,
    trendDirection: 'steady' as const,
  };

  // 1. Severe PM10 dust storm with low PM2.5 = 12 -> must POSTPONE
  const dustStorm = evaluateActivityDecision({ ...cleanBase, pm10: 450 });
  assert.equal(dustStorm.outcome, 'POSTPONE');
  assert.ok((dustStorm.effectiveScore ?? 0) > 215);
  assert.ok(dustStorm.reasons.some((r) => /PM10/i.test(r)));

  // 2. Severe SO2 industrial pollution with low PM2.5 = 12 -> must POSTPONE
  const so2Plume = evaluateActivityDecision({ ...cleanBase, so2: 450 });
  assert.equal(so2Plume.outcome, 'POSTPONE');
  assert.ok((so2Plume.effectiveScore ?? 0) > 215);
  assert.ok(so2Plume.reasons.some((r) => /SO2/i.test(r)));

  // 3. Elevated CO with low PM2.5 -> must escalate from GO to CAUTION/MODIFY/POSTPONE
  const elevatedCo = evaluateActivityDecision({ ...cleanBase, co: 6.0 });
  assert.equal(elevatedCo.outcome, 'CAUTION');
  const severeCo = evaluateActivityDecision({ ...cleanBase, co: 20.0 });
  assert.equal(severeCo.outcome, 'POSTPONE');
  assert.ok(elevatedCo.reasons.some((r) => /CO/i.test(r)));
});

test('O3 and NO2 risk curves are continuous without cliffs and reach POSTPONE under extreme pollution', () => {
  const base = {
    aqiValue: 40,
    aqiStandard: 'US_AQI' as const,
    pm25: 8,
    pm10: 15,
    no2: 15,
    o3: 30,
    so2: 5,
    co: 0.3,
    dominantPollutant: 'o3' as const,
    freshness: 'fresh' as const,
    dataType: 'modeled' as const,
    activity: 'walking' as const,
    intensity: 'low' as const,
    durationMinutes: 20,
    sensitivity: 'general' as const,
    windSpeedKmh: 10,
    trendDirection: 'steady' as const,
  };

  // Eliminate 168 -> 169 O3 cliff
  const o3_168 = evaluateActivityDecision({ ...base, o3: 168 });
  const o3_169 = evaluateActivityDecision({ ...base, o3: 169 });
  const o3_170 = evaluateActivityDecision({ ...base, o3: 170 });
  const o3_420 = evaluateActivityDecision({ ...base, o3: 420 });

  assert.ok((o3_169.effectiveScore ?? 0) - (o3_168.effectiveScore ?? 0) <= 3);
  assert.ok((o3_170.effectiveScore ?? 0) >= (o3_169.effectiveScore ?? 0));
  assert.equal(o3_420.outcome, 'POSTPONE');

  // Eliminate 180 -> 181 NO2 cliff
  const no2_180 = evaluateActivityDecision({ ...base, no2: 180 });
  const no2_181 = evaluateActivityDecision({ ...base, no2: 181 });
  const no2_800 = evaluateActivityDecision({ ...base, no2: 800 });

  assert.ok((no2_181.effectiveScore ?? 0) - (no2_180.effectiveScore ?? 0) <= 3);
  assert.equal(no2_800.outcome, 'POSTPONE');

  // Elevated NO2 provides corridor guidance across all outdoor activities
  for (const act of ['walking', 'running', 'cycling', 'commute', 'outdoor_work', 'school_college'] as const) {
    const res = evaluateActivityDecision({ ...base, no2: 95, activity: act });
    assert.ok(
      res.reasons.some((r) => /NO2/i.test(r)) && res.adjustments.some((a) => /NO2|kerbside|arterial|traffic/i.test(a)),
      `Expected NO2 guidance for ${act}`
    );
  }
});

test('all pollutant risk curves are monotonically non-decreasing and handle single-pollutant and invalid inputs safely', () => {
  const nullBase = {
    aqiValue: null,
    aqiStandard: 'US_AQI' as const,
    pm25: null,
    pm10: null,
    no2: null,
    o3: null,
    so2: null,
    co: null,
    dominantPollutant: null,
    freshness: 'fresh' as const,
    dataType: 'modeled' as const,
    activity: 'walking' as const,
    intensity: 'low' as const,
    durationMinutes: 30,
    sensitivity: 'general' as const,
    windSpeedKmh: 10,
    trendDirection: 'steady' as const,
  };

  // Monotonicity checks for each pollutant individually
  const checkMonotonic = (key: 'pm25' | 'pm10' | 'o3' | 'no2' | 'so2' | 'co', values: number[]) => {
    let prev = -1;
    for (const v of values) {
      const score = evaluateActivityDecision({ ...nullBase, [key]: v }).effectiveScore;
      assert.ok(score !== null, `Single pollutant ${key}=${v} must produce a score`);
      assert.ok(score! >= prev, `Non-monotonic score for ${key} at ${v}: ${score} < ${prev}`);
      prev = score!;
    }
  };

  checkMonotonic('pm25', [0, 5, 9, 15, 25, 35.4, 55.4, 90, 150, 250, 400]);
  checkMonotonic('pm10', [0, 30, 50, 100, 154, 250, 350, 450, 600]);
  checkMonotonic('o3', [0, 40, 60, 100, 140, 168, 169, 170, 208, 300, 450]);
  checkMonotonic('no2', [0, 20, 40, 80, 150, 180, 181, 200, 300, 800]);
  checkMonotonic('so2', [0, 20, 40, 80, 190, 275, 380, 500, 900]);
  checkMonotonic('co', [0, 0.5, 1, 2, 4, 10, 17, 34, 50]);

  // Negative, NaN, and Infinity inputs are never coerced to 0 / GO
  const invalidAll = evaluateActivityDecision({
    ...nullBase,
    pm25: -10,
    pm10: Number.NaN,
    no2: Number.POSITIVE_INFINITY,
    o3: Number.NEGATIVE_INFINITY,
    so2: -1,
    co: Number.NaN,
  });
  assert.equal(invalidAll.effectiveScore, null);
  assert.equal(invalidAll.outcome, 'CAUTION');

  // Invalid PM2.5 (-5) does not mask valid severe PM10 (420)
  const invalidPm25ValidPm10 = evaluateActivityDecision({
    ...nullBase,
    pm25: -5,
    pm10: 420,
  });
  assert.equal(invalidPm25ValidPm10.outcome, 'POSTPONE');

  // Standard independence with multi-pollutant mix
  const multiMix = {
    ...nullBase,
    pm25: 14,
    pm10: 260,
    no2: 110,
    o3: 130,
    so2: 95,
    co: 3.5,
  };
  const dIn = evaluateActivityDecision({ ...multiMix, aqiStandard: 'IN_NAQI', aqiValue: 210 });
  const dUs = evaluateActivityDecision({ ...multiMix, aqiStandard: 'US_AQI', aqiValue: 155 });
  const dEu = evaluateActivityDecision({ ...multiMix, aqiStandard: 'EU_EAQI', aqiValue: 82 });
  assert.equal(dIn.outcome, dUs.outcome);
  assert.equal(dUs.outcome, dEu.outcome);
  assert.equal(dIn.effectiveScore, dUs.effectiveScore);
  assert.equal(dUs.effectiveScore, dEu.effectiveScore);
});

test('decisionEngine distinguishes primary risk driver from secondary elevated PM2.5 >= 35.5 without cluttering negligible pollutants', () => {
  const res = evaluateActivityDecision({
    aqiValue: 200,
    aqiStandard: 'US_AQI',
    pm25: 42, // >= 35.5 secondary threshold, lower risk score than PM10=260
    pm10: 260, // primary risk driver
    no2: 20, // negligible
    o3: 35, // negligible
    so2: 8, // negligible
    co: 0.4, // negligible
    dominantPollutant: 'pm10',
    freshness: 'fresh',
    dataType: 'modeled',
    activity: 'walking',
    intensity: 'low',
    durationMinutes: 30,
    sensitivity: 'general',
    windSpeedKmh: 10,
    trendDirection: 'steady',
  });

  assert.ok(res.reasons.some((r) => /^Primary risk driver: .*PM10/i.test(r)));
  assert.ok(res.reasons.some((r) => /^Additional elevated pollutant: .*PM2\.5.*not summed into score/i.test(r)));
  assert.ok(!res.reasons.some((r) => /\bNO2\b|\bO3\b|\bSO2\b|\bCO\b/.test(r)));
});

test('decisionEngine evaluationContext adapts confidenceNote and defaultReason wording across current, hourly_forecast, and window_forecast', () => {
  const clean = {
    aqiValue: 32,
    aqiStandard: 'US_AQI' as const,
    pm25: 8,
    pm10: 15,
    no2: 12,
    o3: 30,
    so2: 5,
    co: 0.3,
    dominantPollutant: 'pm2_5' as const,
    freshness: 'fresh' as const,
    activity: 'walking' as const,
    intensity: 'low' as const,
    durationMinutes: 30,
    sensitivity: 'general' as const,
    windSpeedKmh: 10,
    trendDirection: 'steady' as const,
  };

  const currentRes = evaluateActivityDecision({
    ...clean,
    dataType: 'modeled',
    evaluationContext: 'current',
  });
  const hourlyForecastRes = evaluateActivityDecision({
    ...clean,
    dataType: 'forecast',
    evaluationContext: 'hourly_forecast',
  });
  const windowForecastRes = evaluateActivityDecision({
    ...clean,
    dataType: 'forecast',
    evaluationContext: 'window_forecast',
  });

  assert.match(currentRes.confidenceNote, /1-hour regional atmospheric model data/i);
  assert.match(currentRes.reasons[0] ?? '', /^Current 1-hour ambient/i);

  assert.match(hourlyForecastRes.confidenceNote, /hourly regional atmospheric forecast data/i);
  assert.match(hourlyForecastRes.reasons[0] ?? '', /^Forecast 1-hour ambient/i);

  assert.match(windowForecastRes.confidenceNote, /multi-hour regional atmospheric forecast data/i);
  assert.match(windowForecastRes.reasons[0] ?? '', /^Forecast peak 1-hour ambient/i);
});
