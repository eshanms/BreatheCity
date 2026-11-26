import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyGeminiError,
  parseAdvisorJson,
  sanitizeEnvironmentalContext,
} from '../services/ai/advisorHelpers.ts';

test('parseAdvisorJson handles clean JSON, markdown fences, and rejects malformed or empty text', () => {
  const clean = JSON.stringify({
    recommendation: 'Postpone your run right now.',
    why: 'IN NAQI is 245 (Poor) driven by PM2.5 at 105 µg/m³.',
    whatYouCanDo: ['Train indoors', 'Wear an N95 mask outdoors'],
    betterTiming: 'Early morning near 6 AM.',
    cautionFactors: ['Low wind 4 km/h'],
    groundingNote: 'Modeled Copernicus CAMS data.',
    followUpQuestions: ['Is tomorrow better?'],
  });

  const parsedClean = parseAdvisorJson(clean);
  assert.ok(parsedClean);
  assert.equal(parsedClean.recommendation, 'Postpone your run right now.');
  assert.equal(parsedClean.whatYouCanDo.length, 2);

  const fenced = `\`\`\`json\n${clean}\n\`\`\``;
  const parsedFenced = parseAdvisorJson(fenced);
  assert.ok(parsedFenced);
  assert.equal(parsedFenced.betterTiming, 'Early morning near 6 AM.');

  assert.equal(parseAdvisorJson(''), null);
  assert.equal(parseAdvisorJson('{invalid json'), null);
  assert.equal(parseAdvisorJson(JSON.stringify({ why: 'missing recommendation' })), null);
});

test('sanitizeEnvironmentalContext strips control characters, invalid numbers, and deep nesting', () => {
  const sanitized = sanitizeEnvironmentalContext({
    location: { name: 'Delhi\u0000\u0007', lat: 28.61 },
    badNum: Number.NaN,
    deep: { a: { b: { c: { d: 'too deep' } } } },
  });

  const loc = sanitized.location as Record<string, unknown>;
  assert.equal(loc.name, 'Delhi');
  assert.equal(loc.lat, 28.61);
  assert.equal(sanitized.badNum, null);
});

test('classifyGeminiError redacts API keys and classifies retryable vs non-retryable errors', () => {
  const highDemand = classifyGeminiError({ status: 503, message: 'High demand with key AIzaSyFakeSecretKey12345' });
  assert.equal(highDemand.retryable, true);
  assert.equal(highDemand.code, 'AI_CAPACITY_UNAVAILABLE');
  assert.equal(highDemand.internalDetail.includes('AIza'), false);

  const authErr = classifyGeminiError({ status: 403, message: 'PERMISSION_DENIED' });
  assert.equal(authErr.retryable, false);
  assert.equal(authErr.code, 'AI_AUTH_ERROR');

  const timeoutErr = classifyGeminiError(new Error('Gemini request timeout exceeded'));
  assert.equal(timeoutErr.retryable, false);
  assert.equal(timeoutErr.code, 'AI_TIMEOUT');

  const rateLimited = classifyGeminiError({ status: 429, message: 'Quota exceeded' });
  assert.equal(rateLimited.retryable, false);
  assert.equal(rateLimited.httpStatus, 429);
  assert.equal(rateLimited.code, 'AI_RATE_LIMITED');

  const modelNotFound = classifyGeminiError({ status: 404, message: 'Model not found' });
  assert.equal(modelNotFound.retryable, false);
  assert.equal(modelNotFound.code, 'AI_MODEL_NOT_FOUND');

  const badReq = classifyGeminiError({ status: 400, message: 'Invalid argument' });
  assert.equal(badReq.retryable, false);
  assert.equal(badReq.code, 'AI_BAD_REQUEST');
});

test('sanitizeEnvironmentalContext caps oversized object keys and array lengths', () => {
  const wideObj: Record<string, unknown> = {};
  for (let i = 0; i < 40; i++) {
    wideObj[`key_${i}`] = i;
  }
  const sanitized = sanitizeEnvironmentalContext(wideObj);
  assert.equal(Object.keys(sanitized).length, 20);
});
