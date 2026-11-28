import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDegradedFallback } from '../services/ai/advisorFallback.ts';
import type { EnvironmentalContext } from '../types/advisor.ts';
import type { DecisionResult } from '../types/decision.ts';

function makeContext(overrides?: Partial<EnvironmentalContext>): EnvironmentalContext {
  return {
    location: {
      name: 'Delhi',
      country: 'India',
      isIndia: true,
      timezone: 'Asia/Kolkata',
    },
    airQuality: {
      standard: 'IN_NAQI',
      standardName: 'Indian NAQI (24h Modeled Estimate)',
      aqiValue: 182,
      categoryLabel: 'Moderate',
      dominantPollutant: 'pm2_5',
      dominantPollutantLabel: 'PM2.5',
      dataType: 'modeled',
      providerName: 'Open-Meteo / Copernicus CAMS',
      timestampIso: '2026-11-27T06:00:00.000Z',
      freshness: 'fresh',
    },
    pollutants: {
      pm2_5_ugm3: 84,
      pm10_ugm3: 132,
      no2_ugm3: 45,
      o3_ugm3: 38,
      co_mgm3: 1.1,
      so2_ugm3: 16,
      nh3_ugm3: null,
    },
    weather: {
      temperatureC: 24,
      humidityPercent: 58,
      windSpeedKmh: 7.4,
      windCompass: 'NW',
    },
    forecast: {
      trendDirection: 'improving',
      deltaNext6h: -24,
      bestWindowTime: '3 PM (Nov 27)',
      bestWindowAqi: 96,
      peakWindowTime: '8 AM (Nov 27)',
      peakWindowAqi: 210,
      summaryText: 'Air quality improves later in the afternoon.',
    },
    decision: {
      activity: 'running',
      sensitivity: 'general',
      outcome: 'MODIFY',
      headline: 'Modify running / jogging to lower exposure',
      reasons: ['Elevated PM2.5 particulate load.'],
      adjustments: ['Lower intensity or move indoors.'],
    },
    ...overrides,
  };
}

const SAMPLE_DECISION: DecisionResult = {
  outcome: 'MODIFY',
  headline: 'Modify running / jogging to lower exposure',
  recommendation: 'Lower intensity or shorten duration.',
  reasons: ['Elevated PM2.5 particulate load.'],
  adjustments: ['Lower intensity or move indoors.'],
  confidenceNote: 'Modeled data.',
  effectiveScore: 165,
};

test('buildDegradedFallback routes urgent symptoms to deterministic emergency guardrail', () => {
  const res = buildDegradedFallback(
    makeContext(),
    SAMPLE_DECISION,
    'I have chest pain and trouble breathing right now'
  );

  assert.equal(res.isAiGenerated, false);
  assert.equal(res.sourceType, 'deterministic-guardrail');
  assert.equal(res.safetyLevel, 'urgent_emergency');
  assert.match(res.recommendation, /seek immediate medical care|emergency/i);
});

test('buildDegradedFallback routes non-urgent symptoms to deterministic symptom guardrail', () => {
  const res = buildDegradedFallback(
    makeContext(),
    SAMPLE_DECISION,
    'My throat hurts and I am coughing after walking outside'
  );

  assert.equal(res.isAiGenerated, false);
  assert.equal(res.sourceType, 'deterministic-guardrail');
  assert.equal(res.safetyLevel, 'non_urgent_symptom');
  assert.match(res.recommendation, /stop or pause outdoor exposure/i);
});

test('buildDegradedFallback produces deterministic telemetry-grounded fallback when no symptoms apply', () => {
  const ctx = makeContext();
  const res = buildDegradedFallback(ctx, SAMPLE_DECISION, 'Can I go running right now?');

  assert.equal(res.isAiGenerated, false);
  assert.equal(res.sourceType, 'deterministic-fallback');
  assert.equal(res.recommendation, 'MODIFY: Lower intensity or shorten duration.');
  assert.match(res.why, /Delhi/);
  assert.match(res.why, /182/);
  assert.match(res.why, /PM2\.5/);
  assert.deepEqual(res.whatYouCanDo, ['Lower intensity or move indoors.']);
  assert.equal(res.betterTiming, 'Cleanest upcoming modeled window is 3 PM (Nov 27) (US AQI 96).');
  assert.deepEqual(res.cautionFactors, [
    'Wind speed: 7.4 km/h',
    'Data origin: modeled (Open-Meteo / Copernicus CAMS)',
  ]);
  assert.equal(res.followUpQuestions.length, 2);
});

test('buildDegradedFallback handles missing AQI, wind, best window, and omitted question cleanly', () => {
  const base = makeContext();
  const res = buildDegradedFallback(
    {
      ...base,
      airQuality: {
        ...base.airQuality,
        aqiValue: null,
        dominantPollutantLabel: null,
      },
      weather: {
        ...base.weather,
        windSpeedKmh: null,
      },
      forecast: {
        ...base.forecast,
        bestWindowTime: null,
        bestWindowAqi: null,
      },
    },
    SAMPLE_DECISION
  );

  assert.equal(res.sourceType, 'deterministic-fallback');
  assert.match(res.why, /baseline in Delhi is unavailable\./i);
  assert.equal(res.betterTiming, base.forecast.summaryText);
  assert.deepEqual(res.cautionFactors, [
    'Wind speed unavailable',
    'Data origin: modeled (Open-Meteo / Copernicus CAMS)',
  ]);
});
