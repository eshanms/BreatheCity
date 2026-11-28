import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AirQualityDataError,
  evaluateFreshness,
  formatCityLocalTime,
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

test('formatCityLocalTime formats observation timestamps in the target city timezone rather than browser timezone', () => {
  const iso = '2026-11-26T06:00:00.000Z';
  assert.equal(formatCityLocalTime(iso, 'Asia/Kolkata'), '11:30 AM'); // UTC+05:30
  assert.equal(formatCityLocalTime(iso, 'Asia/Tokyo'), '03:00 PM'); // UTC+09:00
  assert.equal(formatCityLocalTime(iso, 'America/New_York'), '01:00 AM'); // UTC-05:00
  assert.equal(formatCityLocalTime(null, 'Asia/Kolkata'), 'Unavailable');
});

test('Indian NAQI primary dominantPollutant uses 24h/8h NAQI driver rather than instantaneous current-hour spike', () => {
  const nowMs = Date.UTC(2026, 10, 26, 6, 0, 0); // 11:30 IST
  const times: string[] = [];
  const pm25: number[] = [];
  const pm10: number[] = [];
  const o3: number[] = [];
  const usAqi: number[] = [];

  for (let offset = -24; offset < 12; offset++) {
    const localMs = nowMs + 19800 * 1000 + offset * 3600 * 1000;
    const d = new Date(localMs);
    const iso = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}:00`;
    times.push(iso);
    // 24h avg PM10 = 300 (CPCB subIndex = 250) dominates 24h avg PM2.5 = 60 (CPCB subIndex = 100)
    pm25.push(60);
    pm10.push(300);
    o3.push(35);
    usAqi.push(155);
  }

  const raw = {
    utc_offset_seconds: 19800,
    timezone: 'Asia/Kolkata',
    current: {
      time: times[24],
      pm2_5: 55,
      pm10: 120, // lower instantaneous PM10 subIndex (~113)
      ozone: 220, // instantaneous 1h ozone spike subIndex (~212), would wrongly overwrite PM10
      nitrogen_dioxide: 30,
      us_aqi: 155,
      european_aqi: 60,
    },
    hourly: {
      time: times,
      pm2_5: pm25,
      pm10,
      ozone: o3,
      us_aqi: usAqi,
    },
  };

  const indiaNormalized = normalizeOpenMeteoData(raw, null, DEFAULT_LOCATION, nowMs);
  assert.equal(indiaNormalized.primaryAqi.standard, 'IN_NAQI');
  assert.equal(indiaNormalized.dominantPollutant, 'pm10');
  assert.equal(indiaNormalized.dominantPollutantLabel, 'PM10');

  // Non-Indian location using US_AQI without Open-Meteo us_aqi_* subindices must not leak CPCB fallback
  const globalNormalized = normalizeOpenMeteoData(
    raw,
    null,
    { ...DEFAULT_LOCATION, id: 'jp-tokyo', name: 'Tokyo', country: 'Japan', isIndia: false },
    nowMs
  );
  assert.equal(globalNormalized.primaryAqi.standard, 'US_AQI');
  assert.equal(globalNormalized.dominantPollutant, null);
  assert.equal(globalNormalized.dominantPollutantLabel, null);
  assert.equal(globalNormalized.availableIndices.US_AQI.dominantPollutant, null);
  assert.equal(globalNormalized.availableIndices.US_AQI.dominantPollutantLabel, null);
});

test('normalizeOpenMeteoData preserves standard-specific dominant pollutants from Open-Meteo subindices and labels modeled 1-hour cards', () => {
  const nowMs = Date.UTC(2026, 10, 26, 6, 0, 0); // 11:30 IST
  const times: string[] = [];
  const pm25: number[] = [];
  const pm10: number[] = [];
  const o3: number[] = [];

  for (let offset = -24; offset < 6; offset++) {
    const localMs = nowMs + 19800 * 1000 + offset * 3600 * 1000;
    const d = new Date(localMs);
    const iso = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}:00`;
    times.push(iso);
    pm25.push(55);
    pm10.push(280); // CPCB 24h PM10 subindex (~230) > PM2.5 subindex (~92) -> IN_NAQI driver is pm10
    o3.push(110);
  }

  const raw = {
    utc_offset_seconds: 19800,
    timezone: 'Asia/Kolkata',
    current: {
      time: times[24],
      pm2_5: 55,
      pm10: 280,
      ozone: 110,
      nitrogen_dioxide: 30,
      sulphur_dioxide: 12,
      carbon_monoxide: 700,
      us_aqi: 151,
      us_aqi_pm2_5: 151,
      us_aqi_pm10: 120,
      us_aqi_ozone: 85,
      us_aqi_nitrogen_dioxide: 28,
      us_aqi_sulphur_dioxide: 15,
      us_aqi_carbon_monoxide: 10,
      european_aqi: 78,
      european_aqi_pm2_5: 55,
      european_aqi_pm10: 62,
      european_aqi_ozone: 78,
      european_aqi_nitrogen_dioxide: 20,
      european_aqi_sulphur_dioxide: 10,
    },
    hourly: {
      time: times,
      pm2_5: pm25,
      pm10,
      ozone: o3,
    },
  };

  const normalized = normalizeOpenMeteoData(raw, null, DEFAULT_LOCATION, nowMs);
  assert.equal(normalized.availableIndices.IN_NAQI.dominantPollutant, 'pm10');
  assert.equal(normalized.availableIndices.IN_NAQI.dominantPollutantLabel, 'PM10');
  assert.equal(normalized.availableIndices.US_AQI.dominantPollutant, 'pm2_5');
  assert.equal(normalized.availableIndices.US_AQI.dominantPollutantLabel, 'PM2.5');
  assert.equal(normalized.availableIndices.EU_EAQI.dominantPollutant, 'o3');
  assert.equal(normalized.availableIndices.EU_EAQI.dominantPollutantLabel, 'O3');

  // Modeled pollutant cards must reflect 1-hour modeled averaging rather than claiming 24h/8h station averages
  assert.equal(normalized.pollutants.pm2_5.averagingPeriod, 'Modeled 1-hour');
  assert.equal(normalized.pollutants.o3.averagingPeriod, 'Modeled 1-hour');
  assert.equal(normalized.pollutants.co.averagingPeriod, 'Modeled 1-hour');
  assert.equal(normalized.pollutants.nh3.averagingPeriod, 'Station-only');
});

test('normalizeOpenMeteoData converts hourly CO consistently, joins hourly weather, and computes improving/worsening trends', () => {
  const nowMs = Date.UTC(2026, 10, 26, 6, 0, 0); // 11:30 IST
  const times: string[] = [];
  const co: number[] = [];
  const usAqi: number[] = [];
  const temp: number[] = [];
  const wind: number[] = [];
  const usPm25Sub: Array<number | null> = [];

  for (let offset = 0; offset < 8; offset++) {
    const localMs = nowMs + 19800 * 1000 + offset * 3600 * 1000;
    const d = new Date(localMs);
    const iso = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}:00`;
    times.push(iso);
    co.push(1250); // 1.25 mg/m³
    usAqi.push(160 - offset * 8); // drops by 40 points by hour index 5
    temp.push(21 + offset);
    wind.push(8 + offset);
    usPm25Sub.push(offset === 0 ? 160 : null);
  }

  const rawAq = {
    utc_offset_seconds: 19800,
    timezone: 'Asia/Kolkata',
    current: {
      time: times[0],
      pm2_5: 62,
      carbon_monoxide: 1250,
      us_aqi: 160,
      // Omit current.us_aqi_pm2_5 so extractOpenMeteoSubIndices uses matching hourly slot fallback
    },
    hourly: {
      time: times,
      carbon_monoxide: co,
      us_aqi: usAqi,
      us_aqi_pm2_5: usPm25Sub,
    },
  };

  const rawWx = {
    current: {
      temperature_2m: 21,
      relative_humidity_2m: 50,
      wind_speed_10m: 8,
      wind_direction_10m: 180,
    },
    hourly: {
      time: times,
      temperature_2m: temp,
      relative_humidity_2m: times.map(() => 50),
      wind_speed_10m: wind,
    },
  };

  const improving = normalizeOpenMeteoData(rawAq, rawWx, DEFAULT_LOCATION, nowMs);
  assert.equal(improving.pollutants.co.value, 1.25);
  assert.equal(improving.hourly[0].co, 1.25);
  assert.equal(improving.hourly[0].temperatureC, 21);
  assert.equal(improving.hourly[3].windSpeedKmh, 11);
  assert.equal(improving.weather.windCompass, 'S');
  assert.equal(improving.availableIndices.US_AQI.dominantPollutant, 'pm2_5');
  assert.equal(improving.trend.direction, 'improving');
  assert.match(improving.trend.summaryText, /dropping by 40 points/);

  // Worsening check with missing weather payload
  const worsening = normalizeOpenMeteoData(
    {
      ...rawAq,
      current: { ...rawAq.current, us_aqi: 80 },
      hourly: { ...rawAq.hourly, us_aqi: times.map((_, idx) => 80 + idx * 5) },
    },
    null,
    DEFAULT_LOCATION,
    nowMs
  );
  assert.equal(worsening.weather.temperatureC, null);
  assert.equal(worsening.weather.windCompass, null);
  assert.equal(worsening.trend.direction, 'worsening');
  assert.match(worsening.trend.summaryText, /rising by 25 points/);
});
