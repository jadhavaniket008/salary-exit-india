/**
 * Fixed-window limits held in the database, so they apply across serverless
 * instances. Client addresses are stored only as a keyed hash. Server only.
 */

import { deleteRateLimitsBefore, hitRateLimit } from "./repository";
import { hmacSha256Hex } from "./signature";
import type { SqlExecutor } from "./sql";

export type RateRule = { scope: string; limit: number; windowMs: number };

const MINUTES = 60_000;

export const RATE_RULES = {
  order: { scope: "order", limit: 10, windowMs: 10 * MINUTES },
  confirm: { scope: "confirm", limit: 30, windowMs: 10 * MINUTES },
  status: { scope: "status", limit: 120, windowMs: 10 * MINUTES },
  providerLookup: { scope: "provider-lookup", limit: 20, windowMs: 10 * MINUTES },
  downloadToken: { scope: "download-token", limit: 30, windowMs: 10 * MINUTES },
  download: { scope: "download", limit: 20, windowMs: 10 * MINUTES },
  downloadPerOrder: { scope: "download-order", limit: 10, windowMs: 10 * MINUTES },
} satisfies Record<string, RateRule>;

/**
 * The address the platform reports. Vercel overwrites these headers; behind
 * another proxy, make sure it does the same or the per-address limit can be evaded.
 */
export function clientAddress(request: Request): string {
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown"
  );
}

export type RateResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

export async function checkRateLimit(
  db: SqlExecutor,
  rule: RateRule,
  subject: string,
  secret: string,
  now: Date = new Date()
): Promise<RateResult> {
  const start = Math.floor(now.getTime() / rule.windowMs) * rule.windowMs;
  const bucket = `${rule.scope}:${hmacSha256Hex(`rate|${subject}`, secret).slice(0, 32)}`;
  const hits = await hitRateLimit(db, bucket, new Date(start));
  // Old windows are removed as new ones open.
  if (hits === 1) await deleteRateLimitsBefore(db, new Date(now.getTime() - 60 * MINUTES));
  if (hits <= rule.limit) return { allowed: true };
  return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((start + rule.windowMs - now.getTime()) / 1000)) };
}
