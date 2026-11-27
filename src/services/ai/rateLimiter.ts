export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  maxBuckets?: number;
}

export type RateLimitDecision =
  | { allowed: true; remaining: number; resetAtMs: number }
  | { allowed: false; retryAfterSeconds: number; resetAtMs: number };

interface ClientBucket {
  timestamps: number[];
  lastSeenMs: number;
}

/**
 * Resolves the client IP address for rate limiting.
 * Never trusts spoofable X-Forwarded-For headers unless `trustProxy` is explicitly enabled.
 */
export function resolveClientIp(params: {
  remoteAddress?: string | null;
  forwardedFor?: string | string[] | null;
  trustProxy?: boolean;
}): string {
  if (params.trustProxy && params.forwardedFor) {
    const rawHeader = Array.isArray(params.forwardedFor)
      ? params.forwardedFor[0]
      : params.forwardedFor;
    if (typeof rawHeader === 'string') {
      const firstHop = rawHeader.split(',')[0]?.trim();
      if (firstHop) return firstHop;
    }
  }
  const remote = params.remoteAddress?.trim();
  return remote || 'unknown';
}

/**
 * Lightweight in-memory sliding-window per-client rate limiter.
 *
 * Limitations:
 * - State lives in process memory only, so counters reset on server restart.
 * - Not shared across horizontally scaled instances or multiple worker processes;
 *   multi-instance deployments should place a shared store (e.g. Redis) in front.
 */
export class InMemoryRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxBuckets: number;
  private readonly buckets = new Map<string, ClientBucket>();

  constructor(config: RateLimitConfig) {
    this.windowMs = Math.max(1000, config.windowMs);
    this.maxRequests = Math.max(1, config.maxRequests);
    this.maxBuckets = Math.max(50, config.maxBuckets ?? 2000);
  }

  private prune(nowMs: number): void {
    const cutoff = nowMs - this.windowMs;
    for (const [key, bucket] of this.buckets.entries()) {
      const active = bucket.timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        this.buckets.delete(key);
      } else {
        bucket.timestamps = active;
      }
    }

    while (this.buckets.size >= this.maxBuckets) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }
  }

  consume(clientKey: string, nowMs = Date.now()): RateLimitDecision {
    const key = clientKey || 'unknown';
    const cutoff = nowMs - this.windowMs;
    const existing = this.buckets.get(key);

    if (!existing) {
      if (this.buckets.size >= this.maxBuckets) {
        this.prune(nowMs);
      }
      this.buckets.set(key, { timestamps: [nowMs], lastSeenMs: nowMs });
      return {
        allowed: true,
        remaining: Math.max(0, this.maxRequests - 1),
        resetAtMs: nowMs + this.windowMs,
      };
    }

    // Refresh insertion order for bounded LRU-style eviction
    this.buckets.delete(key);
    const active = existing.timestamps.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      existing.timestamps = active;
      existing.lastSeenMs = nowMs;
      this.buckets.set(key, existing);
      const oldestTs = active[0] ?? nowMs;
      const retryAfterMs = Math.max(1000, oldestTs + this.windowMs - nowMs);
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
        resetAtMs: oldestTs + this.windowMs,
      };
    }

    active.push(nowMs);
    existing.timestamps = active;
    existing.lastSeenMs = nowMs;
    this.buckets.set(key, existing);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      resetAtMs: active[0] + this.windowMs,
    };
  }

  get bucketCount(): number {
    return this.buckets.size;
  }

  clear(): void {
    this.buckets.clear();
  }
}
