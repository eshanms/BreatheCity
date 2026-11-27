import test from 'node:test';
import assert from 'node:assert/strict';
import { AdvisorSessionController } from '../services/ai/advisorSession.ts';
import type { AdvisorStructuredResponse, EnvironmentalContext } from '../types/advisor.ts';
import type { DecisionResult } from '../types/decision.ts';

function makeContext(cityName: string): EnvironmentalContext {
  return {
    location: {
      name: cityName,
      country: 'India',
      isIndia: true,
      timezone: 'Asia/Kolkata',
    },
    airQuality: {
      standard: 'IN_NAQI',
      standardName: 'Indian NAQI (24h Modeled Estimate)',
      aqiValue: 145,
      categoryLabel: 'Moderate',
      dominantPollutant: 'pm2_5',
      dominantPollutantLabel: 'PM2.5',
      dataType: 'modeled',
      providerName: 'Open-Meteo / Copernicus CAMS',
      timestampIso: '2026-11-27T06:00:00.000Z',
      freshness: 'fresh',
    },
    pollutants: {
      pm2_5_ugm3: 55,
      pm10_ugm3: 95,
      no2_ugm3: 34,
      o3_ugm3: 42,
      co_mgm3: 0.8,
      so2_ugm3: 12,
      nh3_ugm3: null,
    },
    weather: {
      temperatureC: 26,
      humidityPercent: 52,
      windSpeedKmh: 9,
      windCompass: 'NW',
    },
    forecast: {
      trendDirection: 'steady',
      deltaNext6h: 0,
      bestWindowTime: '3 PM (Nov 27)',
      bestWindowAqi: 95,
      peakWindowTime: '9 AM (Nov 27)',
      peakWindowAqi: 175,
      summaryText: 'Steady over the next 6 hours.',
    },
    decision: {
      activity: 'running',
      sensitivity: 'general',
      outcome: 'MODIFY',
      headline: 'Modify running / jogging to lower exposure',
      reasons: ['Moderate particulate load.'],
      adjustments: ['Shorten duration to under 30 minutes.'],
    },
  };
}

const SAMPLE_DECISION: DecisionResult = {
  outcome: 'MODIFY',
  headline: 'Modify running / jogging to lower exposure',
  recommendation: 'Lower intensity or shorten duration.',
  reasons: ['Moderate particulate load.'],
  adjustments: ['Shorten duration to under 30 minutes.'],
  confidenceNote: 'Modeled data.',
  effectiveScore: 150,
};

function makeAiResponse(recommendation: string): AdvisorStructuredResponse {
  return {
    recommendation,
    why: 'PM2.5 is elevated.',
    whatYouCanDo: ['Choose quieter green streets'],
    betterTiming: '3 PM (Nov 27)',
    cautionFactors: ['Modeled atmospheric grid'],
    groundingNote: 'AI-assisted response grounded in city data.',
    followUpQuestions: ['When will air quality improve?'],
    isAiGenerated: true,
    sourceType: 'gemini-ai',
  };
}

function makeFallback(ctx: EnvironmentalContext): AdvisorStructuredResponse {
  return {
    recommendation: `Deterministic fallback for ${ctx.location.name}`,
    why: 'Fallback reason',
    whatYouCanDo: ['Check hourly forecast'],
    betterTiming: 'Later today',
    cautionFactors: ['Live AI unavailable'],
    groundingNote: 'Deterministic fallback.',
    followUpQuestions: [],
    isAiGenerated: false,
    sourceType: 'deterministic-fallback',
  };
}

test('AdvisorSessionController aborts and ignores late resolved responses from a previous city', async () => {
  let resolveDelhi!: (value: AdvisorStructuredResponse) => void;
  let capturedSignal: AbortSignal | undefined;

  const controller = new AdvisorSessionController(
    'in-delhi',
    (_q, _ctx, _hist, options) => {
      capturedSignal = options?.signal;
      return new Promise<AdvisorStructuredResponse>((resolve) => {
        resolveDelhi = resolve;
      });
    },
    (ctx) => makeFallback(ctx)
  );

  const delhiCtx = makeContext('Delhi');
  const pendingAsk = controller.ask('Can I run right now?', delhiCtx, SAMPLE_DECISION);
  assert.equal(controller.getSnapshot().loading, true);
  assert.equal(capturedSignal?.aborted, false);

  // Switch city while Delhi request is still pending
  controller.switchCity('in-bengaluru');
  assert.equal(capturedSignal?.aborted, true);
  assert.equal(controller.getSnapshot().cityId, 'in-bengaluru');
  assert.equal(controller.getSnapshot().loading, false);
  assert.equal(controller.getSnapshot().messages.length, 0);

  // Old Delhi request finally resolves -> must NOT contaminate Bengaluru
  resolveDelhi(makeAiResponse('Delhi air quality requires avoiding vigorous outdoor runs.'));
  await pendingAsk;

  const snap = controller.getSnapshot();
  assert.equal(snap.cityId, 'in-bengaluru');
  assert.equal(snap.loading, false);
  assert.equal(snap.messages.length, 0);
});

test('AdvisorSessionController ignores late rejected errors from a superseded city', async () => {
  let rejectDelhi!: (reason?: unknown) => void;

  const controller = new AdvisorSessionController(
    'in-delhi',
    () =>
      new Promise<AdvisorStructuredResponse>((_resolve, reject) => {
        rejectDelhi = reject;
      }),
    (ctx) => makeFallback(ctx)
  );

  const pendingAsk = controller.ask(
    'Is evening safe?',
    makeContext('Delhi'),
    SAMPLE_DECISION
  );

  controller.switchCity('in-bengaluru');
  rejectDelhi(new Error('Gemini upstream 503 error for Delhi'));
  await pendingAsk;

  const snap = controller.getSnapshot();
  assert.equal(snap.cityId, 'in-bengaluru');
  assert.equal(snap.loading, false);
  assert.equal(snap.messages.length, 0);
});

test('AdvisorSessionController prevents duplicate concurrent submissions and preserves active-city follow-up history', async () => {
  const seenHistories: Array<Array<{ role: string; content: string }>> = [];
  let releaseFirst!: (value: AdvisorStructuredResponse) => void;
  let callCount = 0;

  const controller = new AdvisorSessionController(
    'in-bengaluru',
    (_q, _ctx, history) => {
      callCount += 1;
      seenHistories.push(history);
      if (callCount === 1) {
        return new Promise<AdvisorStructuredResponse>((resolve) => {
          releaseFirst = resolve;
        });
      }
      return Promise.resolve(makeAiResponse('Follow-up response for Bengaluru.'));
    },
    (ctx) => makeFallback(ctx)
  );

  const blrCtx = makeContext('Bengaluru');
  const firstPromise = controller.ask('Can I jog at 7 AM?', blrCtx, SAMPLE_DECISION);
  // Duplicate concurrent send while loading is true -> ignored
  await controller.ask('Duplicate question', blrCtx, SAMPLE_DECISION);
  assert.equal(callCount, 1);

  releaseFirst(makeAiResponse('Morning jog in Bengaluru is moderate risk.'));
  await firstPromise;

  assert.equal(controller.getSnapshot().messages.length, 2);
  assert.equal(controller.getSnapshot().loading, false);

  await controller.ask('What about wearing a mask?', blrCtx, SAMPLE_DECISION);
  assert.equal(callCount, 2);
  assert.equal(seenHistories[1].length, 2);
  assert.equal(seenHistories[1][0].role, 'user');
  assert.equal(seenHistories[1][1].role, 'assistant');
  assert.equal(controller.getSnapshot().messages.length, 4);
});
