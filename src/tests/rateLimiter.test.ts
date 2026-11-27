import test from 'node:test';
import assert from 'node:assert/strict';
import { InMemoryRateLimiter, resolveClientIp } from '../services/ai/rateLimiter.ts';

test('InMemoryRateLimiter allows requests up to limit and returns Retry-After when exceeded', () => {
  const limiter = new InMemoryRateLimiter({
    windowMs: 60_000,
    maxRequests: 3,
    maxBuckets: 100,
  });

  const t0 = 1_700_000_000_000;
  const r1 = limiter.consume('10.0.0.1', t0);
  const r2 = limiter.consume('10.0.0.1', t0 + 5_000);
  const r3 = limiter.consume('10.0.0.1', t0 + 10_000);
  const r4 = limiter.consume('10.0.0.1', t0 + 15_000);

  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, true);
  assert.equal(r4.allowed, false);
  if (!r4.allowed) {
    // Oldest request at t0 expires at t0 + 60s -> 45s remaining at t0 + 15s
    assert.equal(r4.retryAfterSeconds, 45);
  }

  // Different client remains unaffected
  const otherClient = limiter.consume('10.0.0.2', t0 + 15_000);
  assert.equal(otherClient.allowed, true);

  // After window expires past oldest timestamp, client is allowed again
  const r5 = limiter.consume('10.0.0.1', t0 + 61_000);
  assert.equal(r5.allowed, true);
});

test('InMemoryRateLimiter bounds bucket map growth', () => {
  const limiter = new InMemoryRateLimiter({
    windowMs: 60_000,
    maxRequests: 5,
    maxBuckets: 50,
  });

  const now = 1_700_000_000_000;
  for (let i = 0; i < 80; i++) {
    limiter.consume(`192.168.1.${i}`, now + i);
  }

  assert.ok(limiter.bucketCount <= 50);
});

test('resolveClientIp ignores X-Forwarded-For unless trustProxy is enabled', () => {
  const untrusted = resolveClientIp({
    remoteAddress: '127.0.0.1',
    forwardedFor: '203.0.113.9, 10.0.0.5',
    trustProxy: false,
  });
  assert.equal(untrusted, '127.0.0.1');

  const trusted = resolveClientIp({
    remoteAddress: '10.0.0.5',
    forwardedFor: '203.0.113.9, 10.0.0.5',
    trustProxy: true,
  });
  assert.equal(trusted, '203.0.113.9');
});
