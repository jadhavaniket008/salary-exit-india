/**
 * Design for a future anonymous salary survey: consent, strict validation,
 * bucketing and small-group suppression. Nothing here collects, stores or sends
 * data. Exact amounts never appear in the stored record, and any field outside
 * the allowlist (names, employers, PAN, Aadhaar, date of birth) is rejected.
 */

import { MAX_AMOUNT } from "@/lib/financial/money";
import { MIN_COHORT_SIZE } from "./benchmark";

export const SURVEY_CONSENT_VERSION = "draft-1";

export const SURVEY_INDUSTRIES = [
  "it-software",
  "it-services",
  "banking-finance",
  "consulting",
  "manufacturing",
  "healthcare-pharma",
  "retail-ecommerce",
  "education",
  "media-telecom",
  "government-psu",
  "other",
] as const;

export const SURVEY_ROLES = [
  "engineering",
  "data-analytics",
  "product-design",
  "sales-marketing",
  "finance-accounting",
  "hr-admin",
  "operations-support",
  "management-leadership",
  "other",
] as const;

export const SURVEY_REGIONS = ["north", "south", "east", "west", "central", "north-east", "outside-india"] as const;

export const SURVEY_WORK_ARRANGEMENTS = ["office", "hybrid", "remote"] as const;

export const SURVEY_AGE_BANDS = ["not-reported", "under-25", "25-34", "35-44", "45-54", "55-plus"] as const;

export const SURVEY_CITIES = [
  "not-reported",
  "delhi-ncr",
  "mumbai",
  "bengaluru",
  "hyderabad",
  "chennai",
  "pune",
  "kolkata",
  "other",
] as const;

export type SalaryBand = "under-3L" | "3L-6L" | "6L-10L" | "10L-15L" | "15L-25L" | "25L-40L" | "40L-60L" | "60L-plus";
export type ExperienceBand = "0-1" | "2-4" | "5-7" | "8-11" | "12-15" | "16-plus";
export type VariableShareBand = "all-fixed" | "up-to-10" | "10-to-20" | "20-to-35" | "over-35";
export type HikeBand = "not-reported" | "pay-cut" | "0-to-5" | "5-to-10" | "10-to-20" | "20-to-35" | "35-plus";

export type SurveyRecord = {
  consentVersion: typeof SURVEY_CONSENT_VERSION;
  salaryBand: SalaryBand;
  fixedPayBand: SalaryBand;
  variablePayBand: SalaryBand | "none";
  variableShareBand: VariableShareBand;
  experienceBand: ExperienceBand;
  industry: (typeof SURVEY_INDUSTRIES)[number];
  role: (typeof SURVEY_ROLES)[number];
  region: (typeof SURVEY_REGIONS)[number];
  city: (typeof SURVEY_CITIES)[number];
  workArrangement: (typeof SURVEY_WORK_ARRANGEMENTS)[number];
  ageBand: (typeof SURVEY_AGE_BANDS)[number];
  hikeBand: HikeBand;
  jobSwitchHikeBand: HikeBand;
  submissionQuarter: string;
};

const ALLOWED_KEYS = [
  "consent",
  "annualFixedPay",
  "annualVariablePay",
  "yearsExperience",
  "industry",
  "role",
  "region",
  "city",
  "workArrangement",
  "ageBand",
  "lastHikePercent",
  "jobSwitchHikePercent",
  "submissionNonce",
];

/** Lower bound of each band is included. */
export function salaryBand(annualTotal: number): SalaryBand {
  if (annualTotal < 300_000) return "under-3L";
  if (annualTotal < 600_000) return "3L-6L";
  if (annualTotal < 1_000_000) return "6L-10L";
  if (annualTotal < 1_500_000) return "10L-15L";
  if (annualTotal < 2_500_000) return "15L-25L";
  if (annualTotal < 4_000_000) return "25L-40L";
  if (annualTotal < 6_000_000) return "40L-60L";
  return "60L-plus";
}

export function experienceBand(years: number): ExperienceBand {
  if (years < 2) return "0-1";
  if (years < 5) return "2-4";
  if (years < 8) return "5-7";
  if (years < 12) return "8-11";
  if (years < 16) return "12-15";
  return "16-plus";
}

export function variableShareBand(fixed: number, variable: number): VariableShareBand {
  const total = fixed + variable;
  if (variable <= 0 || total <= 0) return "all-fixed";
  const share = (variable / total) * 100;
  if (share <= 10) return "up-to-10";
  if (share <= 20) return "10-to-20";
  if (share <= 35) return "20-to-35";
  return "over-35";
}

export function hikeBand(percent: number | null): HikeBand {
  if (percent === null) return "not-reported";
  if (percent < 0) return "pay-cut";
  if (percent < 5) return "0-to-5";
  if (percent < 10) return "5-to-10";
  if (percent < 20) return "10-to-20";
  if (percent < 35) return "20-to-35";
  return "35-plus";
}

export type SurveyValidation = { ok: true; record: SurveyRecord } | { ok: false; errors: string[] };

export function validateSurveyContribution(input: Record<string, unknown>): SurveyValidation {
  // Without explicit consent nothing else is even looked at.
  if (input.consent !== true) return { ok: false, errors: ["Explicit consent is required."] };

  const errors: string[] = [];
  const unknown = Object.keys(input).filter((key) => !ALLOWED_KEYS.includes(key));
  // Field names are not echoed: they could themselves contain personal details.
  if (unknown.length > 0) errors.push("Fields outside the survey are not accepted.");

  const number = (key: string, min: number, max: number): number => {
    const value = input[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      errors.push(`${key} is missing or out of range.`);
      return 0;
    }
    return value;
  };
  const choice = <T extends string>(key: string, options: readonly T[]): T => {
    const value = input[key];
    if (typeof value !== "string" || !(options as readonly string[]).includes(value)) {
      errors.push(`${key} must be one of the listed options.`);
      return options[0];
    }
    return value as T;
  };

  const fixed = number("annualFixedPay", 1, MAX_AMOUNT);
  const variable = number("annualVariablePay", 0, MAX_AMOUNT);
  const years = number("yearsExperience", 0, 60);
  const industry = choice("industry", SURVEY_INDUSTRIES);
  const role = choice("role", SURVEY_ROLES);
  const region = choice("region", SURVEY_REGIONS);
  const workArrangement = choice("workArrangement", SURVEY_WORK_ARRANGEMENTS);
  const city =
    input.city === undefined || input.city === null || input.city === ""
      ? "not-reported"
      : choice("city", SURVEY_CITIES);
  const ageBand =
    input.ageBand === undefined || input.ageBand === null || input.ageBand === ""
      ? "not-reported"
      : choice("ageBand", SURVEY_AGE_BANDS);
  const hike =
    input.lastHikePercent === undefined || input.lastHikePercent === null
      ? null
      : number("lastHikePercent", -100, 1000);
  const switchHike =
    input.jobSwitchHikePercent === undefined || input.jobSwitchHikePercent === null
      ? null
      : number("jobSwitchHikePercent", -100, 1000);
  if (input.submissionNonce !== undefined && (typeof input.submissionNonce !== "string" || !/^[0-9a-f]{32,64}$/.test(input.submissionNonce))) {
    errors.push("submissionNonce is missing or out of range.");
  }

  if (errors.length > 0) return { ok: false, errors };
  const now = new Date();
  const quarter = `${now.getUTCFullYear()}-Q${Math.floor(now.getUTCMonth() / 3) + 1}`;
  return {
    ok: true,
    record: {
      consentVersion: SURVEY_CONSENT_VERSION,
      salaryBand: salaryBand(fixed + variable),
      fixedPayBand: salaryBand(fixed),
      variablePayBand: variable <= 0 ? "none" : salaryBand(variable),
      variableShareBand: variableShareBand(fixed, variable),
      experienceBand: experienceBand(years),
      industry,
      role,
      region,
      city,
      workArrangement,
      ageBand,
      hikeBand: hikeBand(hike),
      jobSwitchHikeBand: hikeBand(switchHike),
      submissionQuarter: quarter,
    },
  };
}

export type SurveyDimension = Exclude<keyof SurveyRecord, "consentVersion">;

export type SurveyGroup = {
  key: Partial<Record<SurveyDimension, string>>;
  count: number;
};

/**
 * Counts by the chosen dimensions. Groups below the minimum size are left out
 * entirely, and no total is returned that would let their size be derived.
 */
export function summariseSurvey(
  records: readonly SurveyRecord[],
  dimensions: readonly SurveyDimension[]
): { groups: SurveyGroup[]; hasSuppressedGroups: boolean } {
  const groups = new Map<string, SurveyGroup>();
  for (const record of records) {
    const key = Object.fromEntries(dimensions.map((d) => [d, record[d]]));
    const id = JSON.stringify(key);
    const group = groups.get(id);
    if (group) group.count += 1;
    else groups.set(id, { key, count: 1 });
  }
  const all = [...groups.values()];
  const published = all.filter((g) => g.count >= MIN_COHORT_SIZE);
  return { groups: published, hasSuppressedGroups: published.length < all.length };
}
