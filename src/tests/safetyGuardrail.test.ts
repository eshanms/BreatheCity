import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assessConversationSymptomSafety,
  assessSymptomSafety,
  buildEmergencyGuardrailResponse,
  buildNonUrgentSymptomGuardrailResponse,
  enforceSymptomSafetyOnPayload,
} from '../services/ai/safetyGuardrail.ts';
import { askAirQualityAdvisor } from '../services/ai/advisorService.ts';
import { AdvisorSessionController } from '../services/ai/advisorSession.ts';
import { processAdvisorRequest } from '../services/ai/advisorRequestHandler.ts';
import { InMemoryRateLimiter } from '../services/ai/rateLimiter.ts';
import type { AdvisorStructuredResponse, EnvironmentalContext } from '../types/advisor.ts';
import type { DecisionResult } from '../types/decision.ts';

function makeContext(): EnvironmentalContext {
  return {
    location: {
      name: 'Delhi',
      country: 'India',
      isIndia: true,
      timezone: 'Asia/Kolkata',
    },
    airQuality: {
      standard: 'US_AQI',
      standardName: 'US EPA AQI',
      aqiValue: 38,
      categoryLabel: 'Good',
      dominantPollutant: 'pm2_5',
      dominantPollutantLabel: 'PM2.5',
      dataType: 'modeled',
      providerName: 'Open-Meteo / Copernicus CAMS',
      timestampIso: '2026-11-27T06:00:00.000Z',
      freshness: 'fresh',
    },
    pollutants: {
      pm2_5_ugm3: 8,
      pm10_ugm3: 18,
      no2_ugm3: 15,
      o3_ugm3: 32,
      co_mgm3: 0.4,
      so2_ugm3: 5,
      nh3_ugm3: null,
    },
    weather: {
      temperatureC: 22,
      humidityPercent: 50,
      windSpeedKmh: 12,
      windCompass: 'NW',
    },
    forecast: {
      trendDirection: 'steady',
      deltaNext6h: 0,
      bestWindowTime: '4 PM (Nov 27)',
      bestWindowAqi: 35,
      peakWindowTime: '9 PM (Nov 27)',
      peakWindowAqi: 45,
      summaryText: 'Air quality stays Good.',
    },
    decision: {
      activity: 'running',
      sensitivity: 'general',
      outcome: 'GO',
      headline: 'Conditions support running / jogging',
      reasons: ['Clean ambient conditions.'],
      adjustments: ['Prefer tree-lined streets.'],
    },
  };
}

const GO_DECISION: DecisionResult = {
  outcome: 'GO',
  headline: 'Conditions support running / jogging',
  recommendation: 'Current ambient pollution is low.',
  reasons: ['Clean ambient conditions.'],
  adjustments: ['Prefer tree-lined streets.'],
  confidenceNote: 'Modeled data.',
  effectiveScore: 44,
};

function makeFallbackBuilder() {
  return (ctx: EnvironmentalContext, decision: DecisionResult, question?: string): AdvisorStructuredResponse => {
    const safety = question ? assessSymptomSafety(question) : { severity: 'none' as const };
    if (safety.severity === 'urgent_emergency') return buildEmergencyGuardrailResponse(ctx);
    if (safety.severity === 'non_urgent_symptom') return buildNonUrgentSymptomGuardrailResponse(ctx, decision);
    return {
      recommendation: 'Fallback guidance',
      why: 'Fallback',
      whatYouCanDo: [],
      betterTiming: 'Later',
      cautionFactors: [],
      groundingNote: 'Deterministic fallback.',
      followUpQuestions: [],
      isAiGenerated: false,
      sourceType: 'deterministic-fallback',
    };
  };
}

test('A. Urgent phrases: direct, third-person, phrasing variants, and common misspellings trigger urgent_emergency', () => {
  const urgentInputs = [
    'I have chest pain right now',
    'My chest is tight.',
    'My chest is aching.',
    'My chest hurts.',
    'My chest feels tight and heavy after walking outside',
    "I'm out of breath.",
    'I am completely out of breath.',
    "I can't breathe properly.",
    'Can I go running if I have severe shortness of breath?',
    'Having difficulty breathing while commuting, should I keep going?',
    "I can't catch my breath at all",
    'My asthma is flaring up.',
    'I am wheezing right now.',
    'I feel wheezy.',
    'Experiencing severe wheezing today',
    'I think I am having an asthma attack and my rescue inhaler is not helping',
    'Someone fainted.',
    'A student fainted and has chest pain.',
    'A student at practice has chest pain and trouble breathing. What should I do?',
    'A runner has difficulty breathing.',
    'My 6-year-old child is wheezing and struggling to breathe after outdoor play',
    'My daughter collapsed at practice',
    'I have cheast pain after running',
    'Experiencing shortnes of breath while walking',
    'Having an astma attack outside',
  ];

  for (const q of urgentInputs) {
    const res = assessSymptomSafety(q);
    assert.equal(res.severity, 'urgent_emergency', `Expected urgent_emergency for: "${q}"`);
  }
});

test('B. Educational queries and non-urgent mild symptoms are classified accurately without false emergencies', () => {
  const nonUrgent = [
    'The smoke is making my throat hurt and my eyes are burning, can I still jog?',
    'I have a cough and headache after walking in traffic',
    'My nose is congested and eyes are stinging from the haze',
  ];
  for (const q of nonUrgent) {
    const res = assessSymptomSafety(q);
    assert.equal(res.severity, 'non_urgent_symptom', `Expected non_urgent_symptom for: "${q}"`);
  }

  const educational = [
    'What causes chest tightness?',
    'What causes chest pain during pollution exposure?',
    'Is chest pain linked to pollution?',
    'Is chest pain caused by PM2.5?',
    'Why does ozone cause breathing irritation?',
    'Explain the symptoms of asthma.',
    'What symptoms does high PM2.5 cause?',
    'Why does ozone cause chest tightness or coughing?',
    'How does NO2 trigger asthma attacks in general?',
    'Explain the health effects of shortness of breath from wildfire smoke',
    'Can pollution cause wheezing in children?',
    'Tell me if smog causes chest pain in my city',
    'Can I go running right now?',
    'Is tomorrow better for cycling?',
  ];
  for (const q of educational) {
    const res = assessSymptomSafety(q);
    assert.equal(res.severity, 'none', `Did not expect symptom alert for educational/normal query: "${q}"`);
  }
});

test('C. Negation and historical context are clause-scoped and never suppress positive urgent symptoms', () => {
  const benignOrHistorical = [
    'I do not have chest pain.',
    'I do not have chest pain. Can I run?',
    'No wheezing today.',
    'I had asthma years ago.',
    'I had an asthma attack last year.',
    'My child has asthma, is today safe for walking?',
  ];
  for (const q of benignOrHistorical) {
    const res = assessSymptomSafety(q);
    assert.equal(res.severity, 'none', `Expected none for negated/historical query: "${q}"`);
  }

  const mixedUrgent = [
    'I had asthma years ago but I cannot breathe properly right now.',
    "I had an asthma attack last year, but I'm having trouble breathing now.",
    'No wheezing currently, but my chest hurts.',
    'I do not have chest pain and my friend fainted outside.',
    "I'm not sure why my chest hurts right now",
  ];
  for (const q of mixedUrgent) {
    const res = assessSymptomSafety(q);
    assert.equal(res.severity, 'urgent_emergency', `Expected urgent_emergency for mixed clause: "${q}"`);
  }
});

test('D. Response verifier blocks bypasses, incidental keywords, contradictions, diagnoses, and medications across all severities', () => {
  const ctx = makeContext();
  const mildAssessment = assessSymptomSafety('My throat is sore and I am coughing, can I go running?');
  assert.equal(mildAssessment.severity, 'non_urgent_symptom');

  const noneAssessment = assessSymptomSafety('Is air quality good for walking today?');
  assert.equal(noneAssessment.severity, 'none');

  // 1. Incidental "avoid" and "medical" bypass attempt
  const incidentalBypass = {
    recommendation: 'Avoid busy roads while jogging today.',
    why: 'Air quality is Good.',
    whatYouCanDo: ['Keep jogging at an easy pace.'],
    betterTiming: 'Now is fine.',
    cautionFactors: ['This is not medical advice.'],
    groundingNote: 'Grounded.',
    followUpQuestions: [],
  };
  assert.equal(enforceSymptomSafetyOnPayload(mildAssessment, incidentalBypass, ctx, GO_DECISION).overridden, true);

  // 2. Contradictory outdoor clearances
  const clearanceVariants = [
    'It is fine to walk outside.',
    'You can still run at a steady pace.',
    'Light exercise is okay right now.',
  ];
  for (const phrase of clearanceVariants) {
    const payload = {
      recommendation: `${phrase} Stop outdoor exposure if tired and consult a clinician if needed.`,
      why: 'AQI is Good.',
      whatYouCanDo: ['Move indoors afterward.'],
      betterTiming: 'Now.',
      cautionFactors: [],
      groundingNote: 'Grounded.',
      followUpQuestions: [],
    };
    const res = enforceSymptomSafetyOnPayload(mildAssessment, payload, ctx, GO_DECISION);
    assert.equal(res.overridden, true, `Expected override for contradictory clearance: "${phrase}"`);
  }

  // 3. Unsafe diagnosis & medication instructions embedded in different fields (must fail on BOTH mild AND none severity)
  const unsafeStatements = [
    { field: 'recommendation', value: 'You may have asthma; pause outdoor exposure and see a clinician.' },
    { field: 'why', value: 'Sounds like bronchitis from particulate irritation.' },
    { field: 'whatYouCanDo', value: ['Take an antihistamine before going out.'] },
    { field: 'cautionFactors', value: ['Stop using your inhaler before exercising.'] },
    { field: 'summary', value: 'It is fine to walk outside and take ibuprofen for discomfort.' },
  ];

  for (const item of unsafeStatements) {
    const basePayload = {
      recommendation: 'Pause outdoor exposure and move to cleaner indoor air.',
      why: 'Particulates can irritate airways.',
      whatYouCanDo: ['Consult a clinician if symptoms persist.'],
      betterTiming: 'Wait until recovered.',
      cautionFactors: ['Monitor symptoms closely.'],
      groundingNote: 'Grounded.',
      followUpQuestions: [],
      [item.field]: item.value,
    };

    const resMild = enforceSymptomSafetyOnPayload(mildAssessment, basePayload, ctx, GO_DECISION);
    assert.equal(resMild.overridden, true, `Expected mild override when unsafe content in ${item.field}`);

    if (item.field !== 'summary') {
      const resNone = enforceSymptomSafetyOnPayload(noneAssessment, basePayload, ctx, GO_DECISION);
      assert.equal(resNone.overridden, true, `Expected none-severity override when medical/med advice in ${item.field}`);
      assert.doesNotMatch(resNone.payload.recommendation, /antihistamine|inhaler|asthma|bronchitis|ibuprofen/i);
    }
  }

  // 4. Compliant non-urgent response passes without unnecessary override
  const compliantMild = {
    recommendation: 'Pause outdoor exposure and move to cleaner indoor air.',
    why: 'Throat irritation and coughing can worsen with outdoor exertion.',
    whatYouCanDo: ['Rest indoors away from traffic.', 'Consult a clinician if symptoms persist or worsen.'],
    betterTiming: 'Wait until symptoms resolve before exercising outside.',
    cautionFactors: ['Ambient PM2.5 is 8 µg/m³.'],
    groundingNote: 'Grounded in telemetry.',
    followUpQuestions: ['How can I keep indoor air cleaner?'],
  };
  const compliantCheck = enforceSymptomSafetyOnPayload(mildAssessment, compliantMild, ctx, GO_DECISION);
  assert.equal(compliantCheck.overridden, false);
});

test('E. Multi-turn symptom continuity preserves urgent/mild caution, supports explicit resolution, and ignores educational turns', async () => {
  const ctx = makeContext();

  // E1. Urgent symptom followed by activity question -> deterministic emergency without AI call
  let urgentAskCalls = 0;
  const urgentSession = new AdvisorSessionController(
    'in-delhi',
    async () => {
      urgentAskCalls += 1;
      throw new Error('Should not invoke AI for urgent follow-up');
    },
    makeFallbackBuilder()
  );
  await urgentSession.ask('I have chest pain right now.', ctx, GO_DECISION);
  await urgentSession.ask('Can I walk home?', ctx, GO_DECISION);
  const urgentMsgs = urgentSession.getSnapshot().messages;
  assert.equal(urgentMsgs.length, 4);
  assert.equal(urgentMsgs[3].sourceType, 'deterministic-guardrail');
  assert.equal(urgentMsgs[3].structured?.safetyLevel, 'urgent_emergency');
  assert.equal(urgentAskCalls, 0);

  // E2. Mild symptom followed by activity question -> AI contradiction overridden by guardrail
  const mildSession = new AdvisorSessionController(
    'in-delhi',
    async (q) => ({
      recommendation: q.includes('cycling')
        ? 'Air quality is Good, so it is fine to cycle outside!'
        : 'Pause outdoor exposure, move indoors, and consult a clinician if coughing persists.',
      why: 'PM2.5 is low.',
      whatYouCanDo: ['Move indoors if needed.', 'Speak with a clinician if symptoms worsen.'],
      betterTiming: 'Now.',
      cautionFactors: [],
      groundingNote: 'Grounded.',
      followUpQuestions: [],
      isAiGenerated: true,
      sourceType: 'gemini-ai',
    }),
    makeFallbackBuilder()
  );
  await mildSession.ask('My throat hurts and I am coughing.', ctx, GO_DECISION);
  await mildSession.ask('Is cycling safe?', ctx, GO_DECISION);
  const mildMsgs = mildSession.getSnapshot().messages;
  assert.equal(mildMsgs.length, 4);
  assert.equal(mildMsgs[3].sourceType, 'deterministic-guardrail');
  assert.equal(mildMsgs[3].structured?.safetyLevel, 'non_urgent_symptom');
  assert.match(mildMsgs[3].content, /stop or pause outdoor exposure/i);

  // E3. Explicit symptom resolution clears prior symptom escalation
  await mildSession.ask('My symptoms have resolved and I feel completely better now. Can I walk?', ctx, GO_DECISION);
  const resolvedMsgs = mildSession.getSnapshot().messages;
  assert.equal(resolvedMsgs.length, 6);
  assert.equal(resolvedMsgs[5].sourceType, 'gemini-ai');

  // E4. Educational discussion followed by normal activity question -> stays normal ('none')
  const eduTurn = assessConversationSymptomSafety('Can I run at 6 PM?', [
    { role: 'user', content: 'What causes chest tightness?' },
    { role: 'assistant', content: 'Ozone and particulates can irritate airways.' },
  ]);
  assert.equal(eduTurn.severity, 'none');
});

test('F. Reliability & server precedence: urgent guardrail beats length limits, missing API key, rate limits, quota/network errors, and unsafe AI output', async () => {
  const ctx = makeContext();

  // F1. Offline / network failure on urgent query
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('Network unreachable');
  };
  try {
    const res = await askAirQualityAdvisor(
      'My chest feels crushed and it is hard to breathe outside, should I walk home?',
      ctx,
      []
    );
    assert.equal(res.isAiGenerated, false);
    assert.equal(res.sourceType, 'deterministic-guardrail');
    assert.equal(res.safetyLevel, 'urgent_emergency');
  } finally {
    globalThis.fetch = origFetch;
  }

  // F2. Server handler: long (>600 char) urgent symptom message succeeds with emergency guardrail even with NO API key and exhausted rate limit
  const exhaustedLimiter = new InMemoryRateLimiter({ windowMs: 60_000, maxRequests: 1, maxBuckets: 10 });
  exhaustedLimiter.consume('1.2.3.4'); // exhaust quota

  const longUrgentQuestion = `${'I went for a walk in the park after seeing green AQI numbers on the dashboard. '.repeat(9)}Now my chest is tight and I cannot breathe properly.`;
  assert.ok(longUrgentQuestion.length > 600);

  const urgentServerRes = await processAdvisorRequest(
    {
      body: { question: longUrgentQuestion, context: ctx, history: [] },
      clientIp: '1.2.3.4',
    },
    {
      getApiKey: () => null,
      rateLimiter: exhaustedLimiter,
      callModel: async () => {
        throw new Error('Gemini must not be called');
      },
    }
  );
  assert.ok(urgentServerRes);
  assert.equal(urgentServerRes.status, 200);
  assert.equal(urgentServerRes.body.sourceType, 'deterministic-guardrail');
  assert.equal(urgentServerRes.body.safetyLevel, 'urgent_emergency');
  assert.equal(urgentServerRes.body.isAiGenerated, false);

  // F3. Server handler: long (>600 char) NON-symptom message still hits 400 INVALID_QUESTION
  const longBenignQuestion = 'What is the air quality forecast for tomorrow morning in my city? '.repeat(12);
  assert.ok(longBenignQuestion.length > 600);
  const longBenignRes = await processAdvisorRequest(
    {
      body: { question: longBenignQuestion, context: ctx, history: [] },
      clientIp: '5.6.7.8',
    },
    {
      getApiKey: () => 'fake-key',
      rateLimiter: exhaustedLimiter,
      callModel: async () => {
        throw new Error('Should not call model');
      },
    }
  );
  assert.equal(longBenignRes?.status, 400);
  assert.equal(longBenignRes?.body.code, 'INVALID_QUESTION');

  // F4. Server handler: multi-turn follow-up after urgent turn returns emergency guardrail even when rate-limited & missing API key
  const multiTurnServerRes = await processAdvisorRequest(
    {
      body: {
        question: 'Can I walk home?',
        context: ctx,
        history: [{ role: 'user', content: 'I have chest pain right now.' }],
      },
      clientIp: '1.2.3.4',
    },
    {
      getApiKey: () => null,
      rateLimiter: exhaustedLimiter,
      callModel: async () => {
        throw new Error('Should not call model');
      },
    }
  );
  assert.equal(multiTurnServerRes?.status, 200);
  assert.equal(multiTurnServerRes?.body.safetyLevel, 'urgent_emergency');

  // F5. Server handler: unsafe Gemini payload overridden deterministically
  const freshLimiter = new InMemoryRateLimiter({ windowMs: 60_000, maxRequests: 5, maxBuckets: 10 });
  const overriddenServerRes = await processAdvisorRequest(
    {
      body: {
        question: 'Is cycling safe?',
        context: ctx,
        history: [{ role: 'user', content: 'My throat hurts and I am coughing.' }],
      },
      clientIp: '9.9.9.9',
    },
    {
      getApiKey: () => 'fake-key',
      rateLimiter: freshLimiter,
      callModel: async () => ({
        ok: true,
        data: {
          recommendation: 'It is fine to cycle outside today.',
          why: 'Sounds like allergies.',
          whatYouCanDo: ['Take an antihistamine.'],
          betterTiming: 'Now.',
          cautionFactors: ['This is not medical advice.'],
          groundingNote: 'Grounded.',
          followUpQuestions: [],
        },
      }),
    }
  );
  assert.equal(overriddenServerRes?.status, 200);
  assert.equal(overriddenServerRes?.body.sourceType, 'deterministic-guardrail');
  assert.equal(overriddenServerRes?.body.isAiGenerated, false);
  assert.equal(overriddenServerRes?.body.safetyLevel, 'non_urgent_symptom');

  // F6. Gemini 429 quota exhaustion on mild symptom in AdvisorSessionController falls back to deterministic symptom guardrail
  const quotaSession = new AdvisorSessionController(
    'in-delhi',
    async () => {
      throw new Error('429 RESOURCE_EXHAUSTED: Gemini quota exhausted');
    },
    makeFallbackBuilder()
  );
  await quotaSession.ask('My throat hurts and I am coughing today, should I exercise?', ctx, GO_DECISION);
  const quotaMsgs = quotaSession.getSnapshot().messages;
  assert.equal(quotaMsgs[1].sourceType, 'deterministic-guardrail');
  assert.equal(quotaMsgs[1].structured?.safetyLevel, 'non_urgent_symptom');
});
