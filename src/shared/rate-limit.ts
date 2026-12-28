import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly resetAt: number;
}

const memoryBuckets = new Map<string, number[]>();

let cachedRedis: Redis | null = null;
const cachedLimiters = new Map<string, Ratelimit>();

function getUpstashLimiter(limit: number, windowSeconds: number): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return null;
  }

  const cacheKey = `${limit}:${windowSeconds}`;
  const existing = cachedLimiters.get(cacheKey);
  if (existing) {
    return existing;
  }

  if (!cachedRedis) {
    cachedRedis = new Redis({ url, token });
  }

  const limiter = new Ratelimit({
    redis: cachedRedis,
    limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
    prefix: 'eshopier:rl',
  });
  cachedLimiters.set(cacheKey, limiter);
  return limiter;
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const upstash = getUpstashLimiter(limit, windowSeconds);
  if (upstash) {
    const res = await upstash.limit(key);
    return {
      allowed: res.success,
      remaining: res.remaining,
      resetAt: res.reset,
    };
  }

  // Clean in-memory sliding-window fallback for local dev and tests.
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const timestamps = (memoryBuckets.get(key) ?? []).filter(
    (ts) => now - ts < windowMs,
  );

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    memoryBuckets.set(key, timestamps);
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + windowMs,
    };
  }

  timestamps.push(now);
  memoryBuckets.set(key, timestamps);
  return {
    allowed: true,
    remaining: Math.max(0, limit - timestamps.length),
    resetAt: now + windowMs,
  };
}
