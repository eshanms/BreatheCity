import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectWebGLCapability,
  latLonToCoordinates,
} from '../components/earth/earthUtils.ts';
import {
  formatLearnTopicLabel,
  HEALTH_IMPACT_TOPICS,
  POLLUTANT_LEARNING_TOPICS,
  POLLUTION_SOURCE_TOPICS,
  SOLUTIONS_LAYERS,
} from '../data/learningContent.ts';
import { CONTEXTUAL_HELP_ENTRIES } from '../data/contextualHelp.ts';

test('latLonToCoordinates maps cardinal equator, prime meridian, and poles accurately on unit sphere', () => {
  const radius = 1.15;

  // Prime Meridian + Equator (0N, 0E) -> (+radius, 0, 0)
  const primeEq = latLonToCoordinates(0, 0, radius);
  assert.ok(Math.abs(primeEq.x - radius) < 1e-6);
  assert.ok(Math.abs(primeEq.y) < 1e-6);
  assert.ok(Math.abs(primeEq.z) < 1e-6);

  // 90E + Equator -> (0, 0, -radius)
  const east90 = latLonToCoordinates(0, 90, radius);
  assert.ok(Math.abs(east90.x) < 1e-6);
  assert.ok(Math.abs(east90.y) < 1e-6);
  assert.ok(Math.abs(east90.z + radius) < 1e-6);

  // North Pole -> (0, +radius, 0)
  const northPole = latLonToCoordinates(90, 0, radius);
  assert.ok(Math.abs(northPole.x) < 1e-6);
  assert.ok(Math.abs(northPole.y - radius) < 1e-6);
  assert.ok(Math.abs(northPole.z) < 1e-6);

  // New Delhi (28.6139N, 77.209E) preserves exact Euclidean sphere radius
  const delhi = latLonToCoordinates(28.6139, 77.209, radius);
  const norm = Math.hypot(delhi.x, delhi.y, delhi.z);
  assert.ok(Math.abs(norm - radius) < 1e-6);
  assert.ok(delhi.x > 0 && delhi.y > 0 && delhi.z < 0);
});

test('Learning Centre dataset includes complete educational coverage for all 7 pollutants and 9 sources', () => {
  const expectedPollutants = ['PM2.5', 'PM10', 'CO', 'NO2', 'SO2', 'O3', 'NH3'];
  const actualFormulas = POLLUTANT_LEARNING_TOPICS.map((p) => p.formula);
  for (const formula of expectedPollutants) {
    assert.ok(actualFormulas.includes(formula), `Missing pollutant entry: ${formula}`);
  }

  for (const p of POLLUTANT_LEARNING_TOPICS) {
    assert.ok(p.whatItIs.length > 20);
    assert.ok(p.formation.length > 20);
    assert.ok(p.commonSources.length > 20);
    assert.ok(p.exposureRoutes.length > 20);
    assert.ok(p.healthEffects.length > 20);
    assert.ok(p.environmentalEffects.length > 20);
    assert.ok(p.exposureReduction.length > 20);
    assert.ok(p.readingInterpretation.length > 20);
  }

  assert.equal(POLLUTION_SOURCE_TOPICS.length, 9);
  assert.ok(HEALTH_IMPACT_TOPICS.length >= 5);
  assert.deepEqual(
    SOLUTIONS_LAYERS.map((s) => s.layer),
    ['Personal Actions', 'Community Actions', 'Systemic Actions']
  );
});

test('Contextual help registry provides plain-language explanations for core metrics and uncertainty', () => {
  const requiredKeys = [
    'what-is-aqi',
    'what-is-pm25',
    'modeled-data',
    'naqi-vs-us-aqi',
    'decision-outcomes',
    'data-freshness',
    'forecast-uncertainty',
  ] as const;

  for (const key of requiredKeys) {
    const entry = CONTEXTUAL_HELP_ENTRIES[key];
    assert.ok(entry, `Missing contextual help topic: ${key}`);
    assert.ok(entry.plainExplanation.length > 30);
    assert.ok(entry.practicalExample.length > 20);
  }
  assert.equal(CONTEXTUAL_HELP_ENTRIES['pollutant-nh3'].learnTopicSlug, 'nh3');
});

test('formatLearnTopicLabel renders readable pollutant formulas and topic titles', () => {
  assert.equal(formatLearnTopicLabel('pm2_5'), 'PM2.5');
  assert.equal(formatLearnTopicLabel('no2'), 'NO2');
  assert.equal(formatLearnTopicLabel('nh3'), 'NH3');
  assert.equal(formatLearnTopicLabel('crop-residue'), 'Agricultural Residue Burning');
});

test('detectWebGLCapability releases temporary WebGL context when WEBGL_lose_context exists', () => {
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  let lostCalled = false;

  (globalThis as Record<string, unknown>).window = {};
  (globalThis as Record<string, unknown>).document = {
    createElement: () => ({
      getContext: () => ({
        getExtension: (name: string) => {
          if (name === 'WEBGL_lose_context') {
            return {
              loseContext: () => {
                lostCalled = true;
              },
            };
          }
          return null;
        },
        getParameter: () => '',
      }),
    }),
  };

  try {
    const cap = detectWebGLCapability();
    assert.equal(cap.supported, true);
    assert.equal(lostCalled, true);
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = origWindow;
    }
    if (origDocument === undefined) {
      delete (globalThis as Record<string, unknown>).document;
    } else {
      (globalThis as Record<string, unknown>).document = origDocument;
    }
  }
});
