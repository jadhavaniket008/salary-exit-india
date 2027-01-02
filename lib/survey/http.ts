/**
 * Request handling for the anonymous survey. Server only.
 * Bodies are never logged. Exact amounts are validated, then discarded.
 */

import { summariseSurvey, validateSurveyContribution, type SurveyDimension } from "@/lib/financial/benchmarking/survey";
import { cohortPublicationLevel, protectAgainstDifferencing } from "@/lib/financial/benchmarking/safeguards";
import { checkRateLimit, clientAddress } from "@/lib/payments/rate-limit";
import type { SqlClient } from "@/lib/payments/sql";
import { getSurveyGate, type SurveyEnv } from "./config";
import { approvedRecords, insertContribution, withdrawContribution } from "./store";

export const SURVEY_BODY_LIMIT = 2 * 1024;

const NO_STORE = { "cache-control": "no-store" };
const respond = (status: number, body: Record<string, unknown>, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...NO_STORE, ...headers } });

export type SurveyDeps = {
  env: SurveyEnv;
  db: SqlClient | null;
  now?: () => Date;
};

function sameOrigin(request: Request): boolean {
  const host = request.headers.get("host") ?? new URL(request.url).host;
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  const referer = request.headers.get("referer");
  if (!referer) return false;
  try {
    return new URL(referer).host === host;
  } catch {
    return false;
  }
}

async function readJson(request: Request): Promise<{ ok: true; value: Record<string, unknown> } | { ok: false; status: number; error: string }> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > SURVEY_BODY_LIMIT) return { ok: false, status: 413, error: "Request is too large." };
  const text = await request.text();
  if (text.length > SURVEY_BODY_LIMIT) return { ok: false, status: 413, error: "Request is too large." };
  try {
    const value = JSON.parse(text) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, status: 400, error: "Invalid request." };
    return { ok: true, value: value as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: "Invalid request." };
  }
}

export async function handleSurveySubmit(request: Request, deps: SurveyDeps): Promise<Response> {
  const gate = getSurveyGate(deps.env, deps.db);
  if (!gate.enabled) return respond(503, { error: "The salary survey is not collecting responses." });
  if (!sameOrigin(request)) return respond(403, { error: "Request origin is not allowed." });

  const parsed = await readJson(request);
  if (!parsed.ok) return respond(parsed.status, { error: parsed.error });

  // Bots that fill the hidden field get a silent success and nothing is stored.
  if (typeof parsed.value.companyWebsite === "string" && parsed.value.companyWebsite.trim() !== "") {
    return new Response(null, { status: 204, headers: NO_STORE });
  }

  const limited = await checkRateLimit(
    gate.db,
    { scope: "survey", limit: 5, windowMs: 10 * 60_000 },
    clientAddress(request),
    gate.secret,
    deps.now?.() ?? new Date()
  );
  if (!limited.allowed) {
    return respond(429, { error: "Too many submissions. Try again later." }, { "retry-after": String(limited.retryAfterSeconds) });
  }

  const { companyWebsite: _honeypot, ...fields } = parsed.value;
  void _honeypot;
  const validated = validateSurveyContribution(fields);
  if (!validated.ok) return respond(400, { error: "The contribution could not be accepted.", details: validated.errors });

  const nonce = typeof fields.submissionNonce === "string" ? fields.submissionNonce : undefined;
  const saved = await insertContribution(gate.db, validated.record, deps.now?.() ?? new Date(), nonce);
  if (saved.duplicate) return respond(409, { error: "This contribution was already received." });
  return respond(201, {
    stored: "bands-only",
    withdrawalToken: saved.withdrawalToken,
    review: saved.reviewState === "quarantined" ? "held-for-review" : "pending-review",
  });
}

export async function handleSurveyAggregates(request: Request, deps: SurveyDeps): Promise<Response> {
  const gate = getSurveyGate(deps.env, deps.db);
  if (!gate.enabled) return respond(503, { error: "The salary survey is not collecting responses." });
  const url = new URL(request.url);
  const dimension = (url.searchParams.get("dimension") ?? "salaryBand") as SurveyDimension;
  const allowed: SurveyDimension[] = ["salaryBand", "experienceBand", "industry", "role", "region", "workArrangement", "hikeBand"];
  if (!allowed.includes(dimension)) return respond(400, { error: "That aggregate dimension is not published." });
  const records = await approvedRecords(gate.db, deps.now?.() ?? new Date());
  const summary = summariseSurvey(records, [dimension]);
  const protectedSlices = protectAgainstDifferencing(
    summary.groups.map((group) => ({ filters: { [dimension]: String(group.key[dimension] ?? "") }, count: group.count }))
  );
  return respond(200, {
    label: "Based on voluntary SalaryExit contributions.",
    representative: false,
    dimension,
    publication: cohortPublicationLevel(records.length),
    groups: protectedSlices.published.map((slice) => ({ key: slice.filters, count: slice.count })),
    suppressed: summary.hasSuppressedGroups || protectedSlices.withheld.length > 0,
  });
}

export function surveyRawAccessDenied(): Response {
  return respond(404, { error: "Raw contributions are not available." });
}

export async function handleSurveyWithdraw(request: Request, deps: SurveyDeps): Promise<Response> {
  const gate = getSurveyGate(deps.env, deps.db);
  if (!gate.enabled) return respond(503, { error: "The salary survey is not collecting responses." });
  if (!sameOrigin(request)) return respond(403, { error: "Request origin is not allowed." });

  const parsed = await readJson(request);
  if (!parsed.ok) return respond(parsed.status, { error: parsed.error });
  const token = typeof parsed.value.withdrawalToken === "string" ? parsed.value.withdrawalToken : "";
  const removed = await withdrawContribution(gate.db, token, deps.now?.() ?? new Date());
  if (!removed) return respond(404, { error: "No contribution matches that withdrawal code." });
  return respond(200, { withdrawn: true });
}
