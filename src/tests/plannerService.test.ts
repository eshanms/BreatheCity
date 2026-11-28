import test from 'node:test';
import assert from 'node:assert/strict';
import type { HourlyAirQualityPoint, NormalizedAirQualityData } from '../types/airQuality.ts';
import { DEFAULT_LOCATION } from '../services/location/cities.ts';
import {
  buildDailyWindowCards,
  buildPlannerHourlyStrip,
  evaluatePlannedActivity,
  findCleanestPlannerSlotHour,
  getRemainingFutureHoursForDate,
  resolvePlannerDateKeys,
} from '../services/planner/plannerService.ts';

function buildHourly(
  specs: Array<{
    date: string;
    hour: number;
    isFuture: boolean;
    usAqi: number;
    pm25?: number;
  }>
): HourlyAirQualityPoint[] {
  return specs.map((s) => {
    const h = s.hour;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    const [, m, d] = s.date.split('-').map(Number);
    const dateLabel = new Date(Date.UTC(2026, m - 1, d)).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    return {
      time: `${s.date}T${String(h).padStart(2, '0')}:00`,
      hourLabel: `${h12} ${suffix}`,
      dateLabel,
      isFuture: s.isFuture,
      usAqi: s.usAqi,
      europeanAqi: Math.round(s.usAqi * 0.4),
      pm2_5: s.pm25 ?? Math.round(s.usAqi * 0.45),
      pm10: s.usAqi < 60 ? Math.round(s.usAqi * 0.7) : 60,
      no2: 30,
      o3: 40,
      co: 0.6,
      so2: 10,
      temperatureC: 24,
      humidityPercent: 55,
      windSpeedKmh: 10,
    };
  });
}

function wrapData(hourly: HourlyAirQualityPoint[], cityName = 'Delhi'): NormalizedAirQualityData {
  return {
    location: { ...DEFAULT_LOCATION, name: cityName },
    provenance: {
      providerName: 'Open-Meteo / Copernicus CAMS',
      dataType: 'modeled',
      stationName: null,
      timestampIso: '2026-11-26T06:30:00.000Z',
      fetchedAtIso: '2026-11-26T06:30:00.000Z',
      ageMinutes: 5,
      freshness: 'fresh',
      explanation: 'Modeled test fixture.',
    },
    primaryAqi: {
      standard: 'US_AQI',
      standardName: 'US EPA AQI',
      value: 140,
      category: null,
      dataType: 'modeled',
      isOfficialStationCalculation: false,
      note: 'Test fixture',
    },
    availableIndices: {
      IN_NAQI: {
        standard: 'IN_NAQI',
        standardName: 'Indian NAQI',
        value: null,
        category: null,
        dataType: 'modeled',
        isOfficialStationCalculation: false,
        note: 'N/A',
      },
      US_AQI: {
        standard: 'US_AQI',
        standardName: 'US EPA AQI',
        value: 140,
        category: null,
        dataType: 'modeled',
        isOfficialStationCalculation: false,
        note: 'Test fixture',
      },
      EU_EAQI: {
        standard: 'EU_EAQI',
        standardName: 'European AQI',
        value: 50,
        category: null,
        dataType: 'modeled',
        isOfficialStationCalculation: false,
        note: 'Test fixture',
      },
    },
    dominantPollutant: 'pm2_5',
    dominantPollutantLabel: 'PM2.5',
    pollutants: {
      pm2_5: {
        id: 'pm2_5',
        label: 'Fine Particulate Matter',
        formula: 'PM2.5',
        value: 52,
        unit: 'µg/m³',
        averagingPeriod: 'Hourly modeled',
        subIndexNAQI: 87,
        statusNote: 'Moderate',
      },
      pm10: {
        id: 'pm10',
        label: 'Coarse Particulate Matter',
        formula: 'PM10',
        value: 60,
        unit: 'µg/m³',
        averagingPeriod: 'Hourly modeled',
        subIndexNAQI: 60,
        statusNote: 'Satisfactory',
      },
      no2: {
        id: 'no2',
        label: 'Nitrogen Dioxide',
        formula: 'NO2',
        value: 30,
        unit: 'µg/m³',
        averagingPeriod: 'Hourly modeled',
        subIndexNAQI: 38,
        statusNote: 'Good',
      },
      o3: {
        id: 'o3',
        label: 'Ground-Level Ozone',
        formula: 'O3',
        value: 40,
        unit: 'µg/m³',
        averagingPeriod: 'Hourly modeled',
        subIndexNAQI: 40,
        statusNote: 'Good',
      },
      co: {
        id: 'co',
        label: 'Carbon Monoxide',
        formula: 'CO',
        value: 0.6,
        unit: 'mg/m³',
        averagingPeriod: 'Hourly modeled',
        subIndexNAQI: 30,
        statusNote: 'Good',
      },
      so2: {
        id: 'so2',
        label: 'Sulphur Dioxide',
        formula: 'SO2',
        value: 10,
        unit: 'µg/m³',
        averagingPeriod: 'Hourly modeled',
        subIndexNAQI: 13,
        statusNote: 'Good',
      },
      nh3: {
        id: 'nh3',
        label: 'Ammonia',
        formula: 'NH3',
        value: null,
        unit: 'µg/m³',
        averagingPeriod: 'Station-only',
        subIndexNAQI: null,
        statusNote: 'Unavailable',
      },
    },
    weather: {
      temperatureC: 24,
      humidityPercent: 55,
      windSpeedKmh: 10,
      windDirectionDeg: 90,
      windCompass: 'E',
      timestamp: '2026-11-26T12:00',
    },
    hourly,
    trend: {
      direction: 'steady',
      deltaNext6h: 0,
      peakUpcomingAqi: 160,
      peakUpcomingTime: '6 PM (Nov 26)',
      bestUpcomingAqi: 75,
      bestUpcomingTime: '2 PM (Nov 27)',
      summaryText: 'Steady.',
    },
    pm25Rolling24hAvg: null,
    pm10Rolling24hAvg: null,
  };
}

test('planner excludes past morning hours on Today after noon and evaluates future Today hours accurately', () => {
  // Simulated 12:00 PM local time: 07:00..11:00 are past, 12:00..23:00 are future
  const specs = [
    ...Array.from({ length: 5 }, (_, i) => ({
      date: '2026-11-26',
      hour: 7 + i,
      isFuture: false,
      usAqi: 190,
      pm25: 110,
    })),
    ...Array.from({ length: 12 }, (_, i) => ({
      date: '2026-11-26',
      hour: 12 + i,
      isFuture: true,
      usAqi: 115,
      pm25: 40,
    })),
  ];
  const data = wrapData(buildHourly(specs));

  const pastMorningEval = evaluatePlannedActivity(
    {
      id: 'past-7am',
      title: 'Morning Walk',
      activityType: 'walking',
      intensity: 'moderate',
      dayOffset: 0,
      startHour: 7,
      durationMinutes: 45,
    },
    data,
    'general'
  );
  assert.equal(pastMorningEval.forecastAvailable, false);
  assert.equal(pastMorningEval.projectedPeakAqi, null);
  assert.equal(pastMorningEval.unavailableReason, 'passed_today');

  const futureEveningEval = evaluatePlannedActivity(
    {
      id: 'future-6pm',
      title: 'Evening Walk',
      activityType: 'walking',
      intensity: 'low',
      dayOffset: 0,
      startHour: 18,
      durationMinutes: 45,
    },
    data,
    'general'
  );
  assert.equal(futureEveningEval.forecastAvailable, true);
  assert.equal(futureEveningEval.projectedPeakAqi, 115);
});

test('planner handles late-night 23:30 rollover cleanly with empty remaining Today hours', () => {
  const specs = [
    { date: '2026-11-26', hour: 7, isFuture: false, usAqi: 180, pm25: 90 },
    { date: '2026-11-26', hour: 23, isFuture: false, usAqi: 160, pm25: 75 },
    ...Array.from({ length: 24 }, (_, hr) => ({
      date: '2026-11-27',
      hour: hr,
      isFuture: true,
      usAqi: 70,
      pm25: 20,
    })),
  ];
  const hourly = buildHourly(specs);
  const data = wrapData(hourly, 'Tokyo');

  const dateKeys = resolvePlannerDateKeys(hourly);
  assert.deepEqual(dateKeys, ['2026-11-26', '2026-11-27']);
  assert.deepEqual(getRemainingFutureHoursForDate(hourly, '2026-11-26'), []);

  const today7Am = evaluatePlannedActivity(
    {
      id: 'late-today',
      title: 'Morning Run',
      activityType: 'running',
      intensity: 'vigorous',
      dayOffset: 0,
      startHour: 7,
      durationMinutes: 45,
    },
    data,
    'general'
  );
  assert.equal(today7Am.forecastAvailable, false);
  assert.equal(today7Am.unavailableReason, 'no_future_today');

  const tomorrow7Am = evaluatePlannedActivity(
    {
      id: 'tomorrow-7am',
      title: 'Morning Run',
      activityType: 'running',
      intensity: 'vigorous',
      dayOffset: 1,
      startHour: 7,
      durationMinutes: 45,
    },
    data,
    'general'
  );
  assert.equal(tomorrow7Am.forecastAvailable, true);
  assert.equal(tomorrow7Am.projectedPeakAqi, 70);
});

test('cleaner forecast window on Day+2 preserves dayOffset=2 and exact calendar date instead of mapping to Tomorrow', () => {
  // Today (Nov 26) afternoon/evening polluted, Tomorrow (Nov 27) polluted, Day+2 (Nov 28) 7 AM clean!
  const specs = [
    ...Array.from({ length: 10 }, (_, i) => ({
      date: '2026-11-26',
      hour: 14 + i,
      isFuture: true,
      usAqi: 175,
      pm25: 85,
    })),
    ...Array.from({ length: 24 }, (_, hr) => ({
      date: '2026-11-27',
      hour: hr,
      isFuture: true,
      usAqi: 165,
      pm25: 80,
    })),
    ...Array.from({ length: 16 }, (_, hr) => ({
      date: '2026-11-28',
      hour: hr,
      isFuture: true,
      usAqi: hr === 7 ? 28 : 140,
      pm25: hr === 7 ? 6 : 52,
    })),
  ];

  const data = wrapData(buildHourly(specs));
  const evalToday = evaluatePlannedActivity(
    {
      id: 'run-now',
      title: 'Afternoon Run',
      activityType: 'running',
      intensity: 'vigorous',
      dayOffset: 0,
      startHour: 15,
      durationMinutes: 45,
    },
    data,
    'general'
  );

  assert.equal(evalToday.forecastAvailable, true);
  assert.ok(evalToday.betterWindow !== null);
  assert.equal(evalToday.betterWindow?.dayOffset, 2);
  assert.equal(evalToday.betterWindow?.startHour, 7);
  assert.match(evalToday.betterWindow?.timeLabel ?? '', /Nov 28/);

  // Re-evaluating the shifted window keeps dayOffset: 2 and gets the Day+2 clean slot
  const shiftedEval = evaluatePlannedActivity(
    {
      id: 'run-now',
      title: 'Afternoon Run',
      activityType: 'running',
      intensity: 'vigorous',
      dayOffset: evalToday.betterWindow!.dayOffset,
      startHour: evalToday.betterWindow!.startHour,
      durationMinutes: 45,
    },
    data,
    'general'
  );
  assert.equal(shiftedEval.forecastAvailable, true);
  assert.equal(shiftedEval.projectedPeakAqi, 28);
  assert.equal(shiftedEval.decision.outcome, 'GO');
});

test('planner passes hourly PM10, SO2, and CO into decision evaluation so clean PM2.5 does not mask severe gas/dust windows', () => {
  const hourly = buildHourly([
    { date: '2026-11-27', hour: 9, isFuture: true, usAqi: 42, pm25: 10 },
  ]).map((pt) => ({
    ...pt,
    pm10: 440,
    so2: 410,
    co: 0.5,
  }));
  const data = wrapData(hourly, 'Delhi');

  const planned = evaluatePlannedActivity(
    {
      id: 'dust-so2-walk',
      title: 'Morning Walk',
      activityType: 'walking',
      intensity: 'low',
      dayOffset: 0,
      startHour: 9,
      durationMinutes: 30,
    },
    data,
    'general'
  );

  assert.equal(planned.forecastAvailable, true);
  assert.equal(planned.decision.outcome, 'POSTPONE');
  assert.ok(planned.decision.reasons.some((r) => /PM10|SO2/i.test(r)));
});

import { evaluateActivityDecision } from '../services/decision/decisionEngine.ts';

test('multi-hour block evaluates worst-hour multi-pollutant exposure without hiding spikes or double-counting duration', () => {
  const cleanHour = buildHourly([
    { date: '2026-11-27', hour: 8, isFuture: true, usAqi: 35, pm25: 10 },
  ])[0];
  const spikeHour = {
    ...buildHourly([{ date: '2026-11-27', hour: 9, isFuture: true, usAqi: 55, pm25: 14 }])[0],
    pm10: 450,
    so2: 420,
  };
  const data = wrapData([cleanHour, spikeHour], 'Delhi');

  const planned = evaluatePlannedActivity(
    {
      id: 'two-hour-walk',
      title: 'Two-Hour Walk',
      activityType: 'walking',
      intensity: 'low',
      dayOffset: 0,
      startHour: 8,
      durationMinutes: 120,
    },
    data,
    'general'
  );

  // Expected score equals evaluating the worst single hour once with durationMinutes: 120
  const expectedWorstSingleHour = evaluateActivityDecision({
    aqiValue: spikeHour.usAqi,
    aqiStandard: 'US_AQI',
    pm25: spikeHour.pm2_5,
    pm10: spikeHour.pm10,
    no2: spikeHour.no2,
    o3: spikeHour.o3,
    so2: spikeHour.so2,
    co: spikeHour.co,
    dominantPollutant: data.dominantPollutant,
    freshness: data.provenance.freshness,
    dataType: 'forecast',
    evaluationContext: 'window_forecast',
    activity: 'walking',
    intensity: 'low',
    durationMinutes: 120,
    sensitivity: 'general',
    windSpeedKmh: spikeHour.windSpeedKmh,
    trendDirection: data.trend.direction,
  });

  assert.equal(planned.forecastAvailable, true);
  assert.equal(planned.matchedHoursCount, 2);
  assert.equal(planned.decision.outcome, 'POSTPONE');
  assert.equal(planned.decision.effectiveScore, expectedWorstSingleHour.effectiveScore);
});

test('findCleanerForecastWindow rejects low-US-AQI high-dust/SO2 traps, evaluates contiguous blocks, and skips missing-hour blocks', () => {
  const date = '2026-11-27';
  const hourly: HourlyAirQualityPoint[] = [
    // Current 07:00..08:00 block (high PM2.5 -> MODIFY/POSTPONE)
    ...buildHourly([
      { date, hour: 7, isFuture: true, usAqi: 185, pm25: 105 },
      { date, hour: 8, isFuture: true, usAqi: 185, pm25: 105 },
    ]),
    // Trap 10:00..11:00 block: low US AQI (42) & low PM2.5 (10), but severe PM10=440 & SO2=410
    ...buildHourly([
      { date, hour: 10, isFuture: true, usAqi: 42, pm25: 10 },
      { date, hour: 11, isFuture: true, usAqi: 42, pm25: 10 },
    ]).map((p) => ({ ...p, pm10: 440, so2: 410 })),
    // Incomplete 13:00 slot (14:00 is missing -> cannot serve a 120-min activity cleanly)
    ...buildHourly([{ date, hour: 13, isFuture: true, usAqi: 25, pm25: 6 }]),
    // Partially clean 16:00..17:00 block where Hour+1 (17:00) spikes -> must be rejected as 16:00 start
    ...buildHourly([
      { date, hour: 16, isFuture: true, usAqi: 30, pm25: 8 },
      { date, hour: 17, isFuture: true, usAqi: 220, pm25: 170 },
    ]),
    // Truly clean contiguous 19:00..20:00 block
    ...buildHourly([
      { date, hour: 19, isFuture: true, usAqi: 34, pm25: 8 },
      { date, hour: 20, isFuture: true, usAqi: 36, pm25: 9 },
    ]),
  ];

  const data = wrapData(hourly, 'Delhi');
  const planned = evaluatePlannedActivity(
    {
      id: 'long-walk',
      title: 'Two-Hour Walk',
      activityType: 'walking',
      intensity: 'low',
      dayOffset: 0,
      startHour: 7,
      durationMinutes: 120,
    },
    data,
    'general'
  );

  assert.ok(planned.betterWindow !== null);
  assert.equal(planned.betterWindow?.startHour, 19);
  assert.equal(planned.betterWindow?.outcome, 'GO');
});

test('planner evaluation uses forecast wording instead of current 1-hour ambient text', () => {
  const singleHour = buildHourly([{ date: '2026-11-27', hour: 9, isFuture: true, usAqi: 32, pm25: 8 }]);
  const multiHour = buildHourly([
    { date: '2026-11-27', hour: 11, isFuture: true, usAqi: 32, pm25: 8 },
    { date: '2026-11-27', hour: 12, isFuture: true, usAqi: 35, pm25: 9 },
  ]);
  const data = wrapData([...singleHour, ...multiHour], 'Bengaluru');

  const singleEval = evaluatePlannedActivity(
    {
      id: 'single-hr',
      title: 'Quick Walk',
      activityType: 'walking',
      intensity: 'low',
      dayOffset: 0,
      startHour: 9,
      durationMinutes: 30,
    },
    data,
    'general'
  );
  assert.match(singleEval.decision.confidenceNote, /hourly regional atmospheric forecast/i);
  assert.match(singleEval.decision.reasons[0] ?? '', /^Forecast 1-hour ambient/i);
  assert.doesNotMatch(singleEval.decision.reasons[0] ?? '', /Current 1-hour/);

  const multiEval = evaluatePlannedActivity(
    {
      id: 'multi-hr',
      title: 'Long Walk',
      activityType: 'walking',
      intensity: 'low',
      dayOffset: 0,
      startHour: 11,
      durationMinutes: 75,
    },
    data,
    'general'
  );
  assert.match(multiEval.decision.confidenceNote, /multi-hour regional atmospheric forecast/i);
  assert.match(multiEval.decision.reasons[0] ?? '', /^Forecast peak 1-hour ambient/i);
  assert.doesNotMatch(multiEval.decision.reasons[0] ?? '', /Current 1-hour/);
});

test('buildPlannerHourlyStrip and buildDailyWindowCards preserve Today past-hour status, late-night rollover, and risk-tier card summaries', () => {
  // Partial day at ~14:00: 06:00..13:00 past, 14:00..22:00 future with varied risk levels
  const specs = [
    ...Array.from({ length: 8 }, (_, i) => ({
      date: '2026-11-27',
      hour: 6 + i,
      isFuture: false,
      usAqi: 180,
      pm25: 90,
    })),
    // Midday remaining (14:00..17:00): moderate/caution band
    ...Array.from({ length: 4 }, (_, i) => ({
      date: '2026-11-27',
      hour: 14 + i,
      isFuture: true,
      usAqi: 85,
      pm25: 25,
    })),
    // Evening (18:00..21:00): hour 19 spikes high so evening card reflects worst-hour risk rather than average
    { date: '2026-11-27', hour: 18, isFuture: true, usAqi: 30, pm25: 7 },
    { date: '2026-11-27', hour: 19, isFuture: true, usAqi: 240, pm25: 190 },
    { date: '2026-11-27', hour: 20, isFuture: true, usAqi: 32, pm25: 8 },
    { date: '2026-11-27', hour: 21, isFuture: true, usAqi: 35, pm25: 8 },
    // Late night (22:00): clean
    { date: '2026-11-27', hour: 22, isFuture: true, usAqi: 28, pm25: 6 },
  ];

  const hourly = buildHourly(specs);
  const strip = buildPlannerHourlyStrip({
    hourly,
    freshness: 'fresh',
    targetDateKey: '2026-11-27',
    dayOffset: 0,
    activity: 'walking',
    intensity: 'moderate',
    durationMinutes: 45,
    sensitivity: 'general',
  });

  assert.equal(strip.length, 18);
  assert.equal(strip[0].hour, 5);
  assert.equal(strip[0].isPast, true); // 05:00 < firstRemainingToday (14)
  assert.equal(strip.find((s) => s.hour === 9)?.isPast, true);
  assert.equal(strip.find((s) => s.hour === 14)?.isPast, false);
  assert.equal(strip.find((s) => s.hour === 22)?.usAqi, 28);

  const cards = buildDailyWindowCards(strip);
  assert.equal(cards.length, 4);
  assert.deepEqual(cards[0], {
    id: 'morning',
    timeRange: '06:00–09:00',
    hours: [6, 7, 8, 9],
    desc: 'Walking, mobility, low-intensity errands.',
    avg: null,
    barHex: '#94A3B8',
    statusLabel: 'Passed',
    title: 'Window passed',
  });
  // Evening card must catch the hour-19 spike (POSTPONE/Avoid outdoor)
  assert.equal(cards[2].id, 'evening');
  assert.equal(cards[2].statusLabel, 'Avoid outdoor');
  assert.equal(cards[2].barHex, '#E11D48');
  assert.equal(cards[3].id, 'night');
  assert.equal(cards[3].statusLabel, 'Good fit');
  assert.equal(cards[3].barHex, '#059669');

  // Cleanest slot excludes passed hours & POSTPONE spike hour (19), picks hour 22 (US AQI 28)
  assert.equal(findCleanestPlannerSlotHour(strip), 22);

  // Late-night rollover with zero remaining Today future hours marks all Today slots past
  const lateNightHourly = buildHourly([
    { date: '2026-11-26', hour: 23, isFuture: false, usAqi: 120, pm25: 45 },
    { date: '2026-11-27', hour: 7, isFuture: true, usAqi: 40, pm25: 10 },
  ]);
  const lateStrip = buildPlannerHourlyStrip({
    hourly: lateNightHourly,
    freshness: 'fresh',
    targetDateKey: '2026-11-26',
    dayOffset: 0,
    activity: 'walking',
    intensity: 'low',
    durationMinutes: 30,
    sensitivity: 'general',
  });
  assert.equal(lateStrip.every((s) => s.isPast), true);
  const lateCards = buildDailyWindowCards(lateStrip);
  assert.equal(lateCards.every((c) => c.statusLabel === 'Passed'), true);
});
