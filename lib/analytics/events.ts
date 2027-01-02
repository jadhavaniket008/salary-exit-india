/**
 * v2 event taxonomy with a strict parameter allowlist. Values must be short
 * category strings — never amounts, names, emails or form contents.
 * See docs/salaryexit-v2/06-analytics-events.md.
 *
 * Existing event names are reused where they mean the same thing:
 * calculator_start → calculator_started, calculator_complete → calculator_use,
 * topmate_click → offer_review_cta_click (lib/analytics/client.ts).
 */

import { readConsentFromStorage } from "@/lib/consent";

export type AnalyticsEvent =
  | "calculator_view"
  | "calculator_started"
  | "calculator_use"
  | "advanced_mode_open"
  | "scenario_loaded"
  | "scenario_compared"
  | "result_explanation_open"
  | "result_card_generated"
  | "result_card_downloaded"
  | "share_intent"
  | "share_action_completed"
  | "challenge_started"
  | "challenge_answered"
  | "challenge_result_viewed"
  | "shared_scenario_visit"
  | "report_preview"
  | "report_downloaded"
  | "negotiation_pack_preview"
  | "business_demo_started"
  | "business_inquiry_click"
  | "partnership_click"
  // Payment funnel: product id only, never amounts or order ids.
  | "checkout_view"
  | "checkout_order_created"
  | "checkout_payment_verified"
  | "checkout_payment_failed"
  | "paid_report_generated"
  | "anonymous_survey_consent"
  | "anonymous_survey_complete";

const PARAM_KEYS = [
  "tool",
  "mode",
  "format",
  "channel",
  "scenario_id",
  "placement",
  "report_type",
  "choice",
  "partner_id",
] as const;

export type AnalyticsParams = Partial<Record<(typeof PARAM_KEYS)[number], string>>;

/** Registry and calculator ids mapped to the one kebab-case id each tool reports. */
const TOOL_ALIASES: Record<string, string> = {
  salary: "salary-calculator",
  salaryRealityCheck: "salary-reality-check",
  ctcToInHand: "ctc-to-in-hand",
  taxRegime: "tax-regime",
  leaveEncashment: "leave-encashment",
  noticeBuyout: "notice-buyout",
  finalSettlement: "final-settlement",
  offerComparison: "offer-comparison",
  salaryHike: "salary-hike",
  reverseSalary: "reverse-salary",
  cityComparison: "city-comparison",
  jobSwitchTax: "job-switch-tax",
  salaryBenchmark: "salary-benchmark",
  payslipAnalyser: "payslip-analyser",
  salaryWrapped: "salary-wrapped",
  salaryWrapped2026: "salary-wrapped",
  salaryUpdates: "salary-updates",
  previousEmployerDeclaration: "form-122",
  investmentProof: "form-124",
  form16Reconciliation: "form-16-reconciliation",
  labourCodeSalary: "labour-code-salary",
  budgetSalary: "budget-salary",
  salaryStructureOptimiser: "salary-structure",
  esopRsu: "esop-rsu",
  governmentSalary: "government-salary",
  salaryNegotiation: "salary-negotiation",
  salaryReports: "salary-reports",
  recruiterDemo: "recruiter-demo",
  apiDocs: "api-docs",
};

export function canonicalToolId(id: string): string {
  return Object.hasOwn(TOOL_ALIASES, id) ? TOOL_ALIASES[id] : id;
}

/** Letters, digits, _ and -, at most 48 chars, and no run of 4+ digits (blocks amounts). */
export function sanitizeParams(params: Record<string, unknown> = {}): Record<string, string> {
  const safe: Record<string, string> = {};
  for (const key of PARAM_KEYS) {
    const value = params[key];
    if (typeof value !== "string") continue;
    if (!/^[A-Za-z0-9_-]{1,48}$/.test(value) || /\d{4,}/.test(value)) continue;
    safe[key] = key === "tool" ? canonicalToolId(value) : value;
  }
  return safe;
}

const sent = new Set<string>();

function allowed(): boolean {
  if (typeof window === "undefined") return false;
  if (process.env.NEXT_PUBLIC_ENABLE_CONSENT_BANNER !== "true") return true;
  try {
    return readConsentFromStorage()?.analytics === true;
  } catch {
    return false;
  }
}

/**
 * Send one event to GA4 and/or Plausible. Each name + parameter combination is
 * sent once per page load unless `once: false` is passed. An event is only
 * remembered as sent when a provider actually received it.
 */
export function trackEvent(
  name: AnalyticsEvent,
  params: AnalyticsParams = {},
  options: { once?: boolean } = {}
): void {
  if (!allowed()) return;
  const safe = sanitizeParams(params);
  if (typeof window.gtag !== "function" && typeof window.plausible !== "function") return;
  if (options.once !== false) {
    const key = `${name}:${JSON.stringify(safe)}`;
    if (sent.has(key)) return;
    sent.add(key);
  }
  if (typeof window.gtag === "function") window.gtag("event", name, safe);
  if (typeof window.plausible === "function") window.plausible(name, { props: safe });
}

/** Test helper. */
export function resetAnalyticsDedupe(): void {
  sent.clear();
}
