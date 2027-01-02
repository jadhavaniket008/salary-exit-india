/**
 * POST /api/v1/salary-breakdown, written against the web Request/Response APIs so
 * it can be tested without Next.js. Server only.
 *
 * Privacy: nothing here logs, stores or echoes back salary values beyond the
 * calculated response to the authenticated caller.
 */

import { matchApiKey, parseKeyHashes, readBearerToken } from "@/lib/business/api-auth";
import { createRateLimiter, type RateLimiter } from "@/lib/business/rate-limit";
import {
  computeOffer,
  MAX_BASIC_SHARE_PERCENT,
  MIN_BASIC_SHARE_PERCENT,
  MIN_FIXED_CTC,
  OFFER_ASSUMPTIONS,
  OFFER_RULE_LABEL,
  type OfferInput,
} from "@/lib/business/offer";
import { MAX_AMOUNT } from "@/lib/financial/money";

export const API_MAX_BODY_BYTES = 4096;
export const API_RATE_LIMIT = 60;
export const API_RATE_WINDOW_MS = 60_000;

export type ApiRequestBody = Omit<OfferInput, "roleTitle">;
export type ApiFieldError = { field: string; message: string };

const NUMBER_FIELDS = {
  fixedCtc: { min: MIN_FIXED_CTC, max: MAX_AMOUNT, fallback: undefined },
  variablePay: { min: 0, max: MAX_AMOUNT, fallback: 0 },
  joiningBonus: { min: 0, max: MAX_AMOUNT, fallback: 0 },
  basicSharePercent: { min: MIN_BASIC_SHARE_PERCENT, max: MAX_BASIC_SHARE_PERCENT, fallback: 40 },
} as const;

export function validateApiBody(
  body: unknown
): { ok: true; value: ApiRequestBody } | { ok: false; errors: ApiFieldError[] } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: [{ field: "body", message: "Body must be a JSON object." }] };
  }
  const record = body as Record<string, unknown>;
  const errors: ApiFieldError[] = [];

  for (const key of Object.keys(record)) {
    if (key !== "regime" && !Object.hasOwn(NUMBER_FIELDS, key)) {
      errors.push({ field: key.slice(0, 40), message: "Unknown field." });
    }
  }

  const numbers = {} as Record<keyof typeof NUMBER_FIELDS, number>;
  for (const [field, rule] of Object.entries(NUMBER_FIELDS) as [keyof typeof NUMBER_FIELDS, (typeof NUMBER_FIELDS)[keyof typeof NUMBER_FIELDS]][]) {
    const raw = Object.hasOwn(record, field) ? record[field] : rule.fallback;
    if (raw === undefined) errors.push({ field, message: "Required." });
    else if (typeof raw !== "number" || !Number.isFinite(raw)) errors.push({ field, message: "Must be a number." });
    else if (raw < rule.min || raw > rule.max) {
      errors.push({ field, message: `Must be between ${rule.min} and ${rule.max}.` });
    } else numbers[field] = raw;
  }

  const regime = record.regime;
  if (regime !== "new" && regime !== "old") errors.push({ field: "regime", message: "Required: \"new\" or \"old\"." });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { ...numbers, regime: regime as ApiRequestBody["regime"] } };
}

export function buildBreakdownResponse(input: ApiRequestBody) {
  const result = computeOffer(input);
  const r = Math.round;
  return {
    estimate: true,
    ruleSet: OFFER_RULE_LABEL,
    currency: "INR",
    annual: {
      fixedGross: r(result.fixedGross),
      basic: r(result.basic),
      employerPf: r(result.employerPf),
      gratuityAccrual: r(result.gratuity),
      incomeTax: r(result.annualTax),
      variableAfterTax: r(result.variableNet),
      joiningBonusAfterTax: r(result.joiningBonusNet),
      firstYearCashAfterTax: r(result.firstYearCash),
    },
    monthly: {
      fixedGross: r(result.monthlyGross),
      employeePf: r(result.monthlyPf),
      professionalTax: r(result.monthlyProfessionalTax),
      incomeTaxOnFixedPay: r(result.monthlyTax),
      takeHome: r(result.monthlyTakeHome),
    },
    assumptions: OFFER_ASSUMPTIONS,
    disclaimer: "Estimate only. Not payroll output, tax filing or legal advice.",
  };
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

function failure(
  status: number,
  code: string,
  message: string,
  headers?: Record<string, string>,
  details?: ApiFieldError[]
): Response {
  return json(status, { error: { code, message, ...(details ? { details } : {}) } }, headers);
}

/** Reads at most the size limit; returns null when the body is larger. */
async function readLimitedBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length")) > API_MAX_BODY_BYTES) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > API_MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export type ApiConfig = {
  /** Raw SALARY_API_KEYS value. */
  keyHashes: string | undefined;
  pilotEnabled: boolean;
  limiter: RateLimiter;
  now?: number;
};

export function createApiLimiter(): RateLimiter {
  return createRateLimiter({ limit: API_RATE_LIMIT, windowMs: API_RATE_WINDOW_MS });
}

export async function handleSalaryBreakdown(request: Request, config: ApiConfig): Promise<Response> {
  const hashes = parseKeyHashes(config.keyHashes);
  if (!config.pilotEnabled || hashes.length === 0) {
    return failure(503, "api_disabled", "The pilot API is not enabled.");
  }

  const keyId = matchApiKey(readBearerToken(request.headers.get("authorization")), hashes);
  if (!keyId) {
    return failure(401, "unauthorized", "A valid API key is required.", { "WWW-Authenticate": "Bearer" });
  }

  const rate = config.limiter.check(keyId, config.now);
  const rateHeaders = {
    "RateLimit-Limit": String(rate.limit),
    "RateLimit-Remaining": String(rate.remaining),
  };
  if (!rate.allowed) {
    return failure(429, "rate_limited", "Too many requests.", {
      ...rateHeaders,
      "Retry-After": String(rate.retryAfterSeconds),
    });
  }

  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return failure(415, "unsupported_media_type", "Send Content-Type: application/json.", rateHeaders);
  }

  let body: unknown;
  try {
    const text = await readLimitedBody(request);
    if (text === null) {
      return failure(413, "payload_too_large", `Body must be at most ${API_MAX_BODY_BYTES} bytes.`, rateHeaders);
    }
    body = JSON.parse(text);
  } catch {
    return failure(400, "invalid_json", "Body is not valid JSON.", rateHeaders);
  }

  const validation = validateApiBody(body);
  if (!validation.ok) {
    return failure(400, "invalid_request", "Request validation failed.", rateHeaders, validation.errors);
  }
  return json(200, buildBreakdownResponse(validation.value), rateHeaders);
}
