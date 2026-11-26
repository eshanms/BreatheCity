import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AirQualityDataError,
  evaluateFreshness,
  normalizeOpenMeteoData,
} from '../services/air-quality/normalizer.ts';
import { DEFAULT_LOCATION } from '../services/location/cities.ts';
import {
  evaluatePlannedActivity,
  resolvePlannerDateKeys,
} from '../services/planner/plannerService.ts';

test('normalizeOpenMeteoData rejects malformed API responses', () => {
  assert.throws(
    () => normalizeOpenMeteoData(null, null, DEFAULT_LOCATION),
    (err: unknown) => err instanceof AirQualityDataError && err.code === 'MALFORMED_RESPONSE'
  );

  assert.throws(
    () => normalizeOpenMeteoData({}, null, DEFAULT_LOCATION),
    (err: unknown) => err instanceof AirQualityDataError && err.code === 'MALFORMED_RESPONSE'
  );
});

test('missing pollutant values remain null and CO µg/m³ converts accurately to mg/m³', () => {
  const nowMs = Date.UTC(2026, 10, 25, 10, 0, 0); // 15:30 IST
  const raw = {
    utc_offset_seconds: 19800,
    timezone: 'Asia/Kolkata',
    current: {
      time: '2026-11-25T15:00',
      pm2_5: 42.5,
      pm10: null,
      nitrogen_dioxide: 0, // explicit zero should remain 0
      carbon_monoxide: 1500, // 1500 µg/m³ -> 1.5 mg/m³
      ozone: undefined,
      us_aqi: 118,
      european_aqi: 45,
    },
    hourly: {
      time: [],
    },
  };

  const normalized = normalizeOpenMeteoData(raw, null, DEFAULT_LOCATION, nowMs);
  assert.equal(normalized.pollutants.pm2_5.value, 42.5);
  assert.equal(normalized.pollutants.pm10.value, null);
  assert.equal(normalized.pollutants.no2.value, 0);
  assert.equal(normalized.pollutants.co.value, 1.5);
  assert.equal(normalized.pollutants.co.unit, 'mg/m³');
  assert.equal(normalized.pollutants.o3.value, null);
  assert.equal(normalized.pollutants.nh3.value, null);
  assert.equal(normalized.provenance.freshness, 'fresh');
  assert.equal(normalized.availableIndices.IN_NAQI.value, null);
  assert.equal(normalized.primaryAqi.standard, 'US_AQI');
  assert.equal(normalized.trend.direction, 'insufficient');
});

test('normalizeOpenMeteoData computes modeled IN_NAQI when 24h rolling history exists and preserves modeled provenance', () => {
  const nowMs = Date.UTC(2026, 10, 26, 6, 0, 0); // 11:30 IST on Nov 26
  const times: string[] = [];
  const pm25: number[] = [];
  const pm10: number[] = [];
  const no2: number[] = [];
  const usAqi: number[] = [];

  // 24 past hours + 24 future hours in Asia/Kolkata (+05:30)
  for (let offset = -24; offset < 24; offset++) {
    const localMs = nowMs + 19800 * 1000 + offset * 3600 * 1000;
    const d = new Date(localMs);
    const iso = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}:00`;
    times.push(iso);
    pm25.push(offset < 0 ? 90 : offset < 6 ? 150 : 25);
    pm10.push(110);
    no2.push(40);
    usAqi.push(offset < 0 ? 165 : offset < 6 ? 195 : 70);
  }

  const raw = {
    utc_offset_seconds: 19800,
    timezone: 'Asia/Kolkata',
    current: {
      time: times[24],
      pm2_5: 150,
      pm10: 110,
      nitrogen_dioxide: 40,
      us_aqi: 195,
      european_aqi: 75,
    },
    hourly: {
      time: times,
      pm2_5: pm25,
      pm10,
      nitrogen_dioxide: no2,
      us_aqi: usAqi,
    },
  };

  const normalized = normalizeOpenMeteoData(raw, null, DEFAULT_LOCATION, nowMs);
  assert.equal(normalized.primaryAqi.standard, 'IN_NAQI');
  assert.equal(normalized.primaryAqi.value, 200); // PM2.5 24h avg = 90 -> subIndex 200
  assert.equal(normalized.primaryAqi.isOfficialStationCalculation, false);
  assert.equal(normalized.primaryAqi.dataType, 'modeled');

  // Evaluate Today high-AQI run -> should suggest cleaner upcoming forecast window
  const runEval = evaluatePlannedActivity(
    {
      id: 'run-1',
      title: 'Afternoon Run',
      activityType: 'running',
      intensity: 'vigorous',
      dayOffset: 0,
      startHour: 13,
      durationMinutes: 45,
    },
    normalized,
    'general'
  );
  assert.equal(runEval.forecastAvailable, true);
  assert.ok(runEval.decision.outcome === 'MODIFY' || runEval.decision.outcome === 'POSTPONE');
  assert.ok(runEval.betterWindow !== null);
  assert.ok((runEval.betterWindow?.projectedAqi ?? 999) < (runEval.projectedPeakAqi ?? 0));
});

test('evaluateFreshness classifies fresh, aging, stale, and unknown timestamps accurately', () => {
  const ref = Date.UTC(2026, 10, 25, 12, 0, 0);
  assert.equal(evaluateFreshness(new Date(ref - 30 * 60000).toISOString(), ref).freshness, 'fresh');
  assert.equal(evaluateFreshness(new Date(ref - 150 * 60000).toISOString(), ref).freshness, 'aging');
  assert.equal(evaluateFreshness(new Date(ref - 360 * 60000).toISOString(), ref).freshness, 'stale');
  assert.equal(evaluateFreshness(null, ref).freshness, 'unknown');
  assert.equal(evaluateFreshness('not-a-date', ref).freshness, 'unknown');
});

test('planner handles missing forecast gracefully without fabricating advice', () => {
  const evaluation = evaluatePlannedActivity(
    {
      id: '1',
      title: 'Morning Run',
      activityType: 'running',
      intensity: 'vigorous',
      dayOffset: 0,
      startHour: 7,
      durationMinutes: 45,
    },
    null,
    'general'
  );

  assert.equal(evaluation.forecastAvailable, false);
  assert.equal(evaluation.projectedAvgAqi, null);
  assert.equal(evaluation.decision.outcome, 'CAUTION');
});

test('resolvePlannerDateKeys keeps Today vs Tomorrow accurate during late-night 23:xx rollover', () => {
  const keys = resolvePlannerDateKeys([
    {
      time: '2026-11-26T23:00',
      hourLabel: '11 PM',
      dateLabel: 'Nov 26',
      isFuture: false,
      usAqi: 80,
      europeanAqi: 30,
      pm2_5: 25,
      pm10: 45,
      no2: 20,
      o3: 30,
      co: 0.5,
      so2: 10,
      temperatureC: 20,
      humidityPercent: 55,
      windSpeedKmh: 10,
    },
    {
      time: '2026-11-27T00:00',
      hourLabel: '12 AM',
      dateLabel: 'Nov 27',
      isFuture: true,
      usAqi: 75,
      europeanAqi: 28,
      pm2_5: 22,
      pm10: 40,
      no2: 18,
      o3: 28,
      co: 0.5,
      so2: 9,
      temperatureC: 19,
      humidityPercent: 58,
      windSpeedKmh: 9,
    },
  ]);
  assert.deepEqual(keys, ['2026-11-26', '2026-11-27']);
});
