/**
 * Fixed-window rate limit held in memory. It is per server instance and not
 * durable: restarts, redeploys and additional instances each start a new count.
 */

export type RateDecision = {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
};

export type RateLimiter = { check: (key: string, now?: number) => RateDecision };

export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }): RateLimiter {
  // Keys are configured API key hashes, so the map stays as small as the key list.
  const windows = new Map<string, { start: number; count: number }>();
  return {
    check(key, now = Date.now()) {
      let current = windows.get(key);
      if (!current || now - current.start >= windowMs) {
        current = { start: now, count: 0 };
        windows.set(key, current);
      }
      const allowed = current.count < limit;
      if (allowed) current.count += 1;
      return {
        allowed,
        limit,
        remaining: limit - current.count,
        retryAfterSeconds: Math.max(1, Math.ceil((current.start + windowMs - now) / 1000)),
      };
    },
  };
}
