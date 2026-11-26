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
