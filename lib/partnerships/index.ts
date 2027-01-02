/**
 * Paid partnership records. Fails closed: nothing is shown unless the
 * partnerships flag is on AND a valid, active, recently reviewed record exists.
 * Add a record only after a written agreement and a review of its claims.
 */

import { FEATURE_FLAGS } from "@/lib/feature-flags";
import type { CalculatorSlug } from "@/lib/routes";
import { TOOL_REGISTRY, type ToolId } from "@/lib/tools/registry";

export type PartnerPlacementId = CalculatorSlug | ToolId;

export type PartnerCategory =
  | "tax-filing"
  | "insurance"
  | "investment-education"
  | "career-services"
  | "software";

export type PartnerRecord = {
  /** Analytics id sent as partner_id. */
  id: string;
  displayName: string;
  category: PartnerCategory;
  description: string;
  /** Exact https destination agreed with the partner. */
  approvedUrl: string;
  calculators: readonly PartnerPlacementId[];
  disclosure: string;
  eligibility: string;
  active: boolean;
  /** Date of the last editorial review, YYYY-MM-DD. */
  reviewDate: string;
  campaignId: string;
};

/** A review older than this hides the record until it is reviewed again. */
export const PARTNER_REVIEW_VALID_DAYS = 180;

export const PARTNERS: readonly PartnerRecord[] = [];

const CALCULATOR_SLUGS: Record<CalculatorSlug, true> = {
  salary: true,
  salaryRealityCheck: true,
  ctcToInHand: true,
  taxRegime: true,
  hra: true,
  gratuity: true,
  leaveEncashment: true,
  noticeBuyout: true,
  finalSettlement: true,
  offerComparison: true,
  salaryHike: true,
  epf: true,
  reverseSalary: true,
};

const CATEGORIES: readonly PartnerCategory[] = [
  "tax-filing",
  "insurance",
  "investment-education",
  "career-services",
  "software",
];

/** Matches the analytics parameter rule, so ids are never silently dropped. */
const isSafeId = (value: string) => /^[A-Za-z0-9_-]{1,48}$/.test(value) && !/\d{4,}/.test(value);

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.username === "" && url.password === "";
  } catch {
    return false;
  }
}

function parseIsoDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time)) return null;
  // Reject dates such as 30 February that Date would roll over.
  return new Date(time).toISOString().slice(0, 10) === value ? time : null;
}

/** Returns a list of problems; an empty list means the record is well formed. */
export function validatePartner(record: PartnerRecord): string[] {
  const problems: string[] = [];
  if (!isSafeId(record.id)) problems.push("id must be a short analytics-safe slug.");
  if (!isSafeId(record.campaignId)) problems.push("campaignId must be a short analytics-safe slug.");
  for (const key of ["displayName", "description", "disclosure", "eligibility"] as const) {
    if (record[key].trim() === "") problems.push(`${key} is required.`);
  }
  if (!CATEGORIES.includes(record.category)) problems.push("category is not supported.");
  if (!isHttpsUrl(record.approvedUrl)) problems.push("approvedUrl must be an https URL without credentials.");
  if (record.calculators.length === 0) problems.push("calculators must list at least one placement.");
  if (!record.calculators.every((c) => Object.hasOwn(CALCULATOR_SLUGS, c) || Object.hasOwn(TOOL_REGISTRY, c))) {
    problems.push("calculators contains an unknown placement.");
  }
  if (parseIsoDate(record.reviewDate) === null) problems.push("reviewDate must be a real YYYY-MM-DD date.");
  return problems;
}

/** `today` is YYYY-MM-DD. */
export function selectPartner(
  placement: PartnerPlacementId,
  today: string,
  options: { enabled?: boolean; records?: readonly PartnerRecord[] } = {}
): PartnerRecord | null {
  const { enabled = FEATURE_FLAGS.partnerships, records = PARTNERS } = options;
  const now = parseIsoDate(today);
  if (!enabled || now === null) return null;
  return (
    records.find((record) => {
      if (record.active !== true || !record.calculators.includes(placement)) return false;
      if (validatePartner(record).length > 0) return false;
      const ageDays = (now - (parseIsoDate(record.reviewDate) as number)) / 86_400_000;
      return ageDays >= 0 && ageDays <= PARTNER_REVIEW_VALID_DAYS;
    }) ?? null
  );
}

/** Destination with fixed campaign attribution only. Never add user data here. */
export function partnerHref(record: PartnerRecord): string {
  const url = new URL(record.approvedUrl);
  url.searchParams.set("utm_source", "salaryexit");
  url.searchParams.set("utm_campaign", record.campaignId);
  return url.toString();
}
