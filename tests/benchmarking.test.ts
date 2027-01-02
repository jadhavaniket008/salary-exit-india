import { describe, expect, it } from "vitest";
import { checkAffordability } from "@/lib/financial/benchmarking/affordability";
import { benchmarkSalary, MIN_COHORT_SIZE } from "@/lib/financial/benchmarking/benchmark";
import {
  BENCHMARK_PROVIDERS,
  validateDatasetMetadata,
  type DataProvider,
  type DatasetMetadata,
} from "@/lib/financial/benchmarking/provider";
import { compareWithRange } from "@/lib/financial/benchmarking/range";
import {
  experienceBand,
  hikeBand,
  salaryBand,
  summariseSurvey,
  validateSurveyContribution,
  variableShareBand,
  type SurveyRecord,
} from "@/lib/financial/benchmarking/survey";

// Synthetic test-only dataset; it is never registered in the product.
const metadata: DatasetMetadata = {
  id: "synthetic",
  name: "Synthetic test data",
  population: "Invented records for tests",
  asOfDate: "2026-01-01",
  geography: "Nowhere",
  salaryDefinition: "Annual fixed pay",
  currency: "INR",
  sampleSize: 30,
  methodology: "Generated sequence",
  limitations: ["Not real"],
  dataUseRights: "Test fixture",
};
/** ₹10,000 … n × ₹10,000, deliberately unsorted. */
const provider = (n: number, meta: DatasetMetadata = metadata): DataProvider => ({
  metadata: meta,
  getCohort: () => Array.from({ length: n }, (_, i) => (n - i) * 10_000),
});
const query = { role: "x", geography: "y", experienceBand: "z" };

describe("benchmark provider", () => {
  it("ships with no dataset, so nothing is ever computed", () => {
    expect(BENCHMARK_PROVIDERS).toHaveLength(0);
    expect(benchmarkSalary("synthetic", query)).toEqual({ status: "unavailable" });
  });

  it("computes percentiles for a registered synthetic dataset", () => {
    // n = 30. p25 position 7.25 → 82,500; median 14.5 → 155,000; p75 21.75 → 227,500.
    expect(benchmarkSalary("synthetic", query, [provider(30)])).toMatchObject({
      status: "ok",
      cohortSize: 30,
      p25: 82_500,
      median: 155_000,
      p75: 227_500,
    });
  });

  it("suppresses cohorts below 30", () => {
    expect(MIN_COHORT_SIZE).toBe(30);
    expect(benchmarkSalary("synthetic", query, [provider(29)])).toEqual({ status: "suppressed" });
    expect(benchmarkSalary("synthetic", query, [provider(0)])).toEqual({ status: "suppressed" });
  });

  it("refuses a dataset with incomplete metadata or no usage rights", () => {
    const bad = { ...metadata, dataUseRights: " ", limitations: [], sampleSize: 0 };
    expect(validateDatasetMetadata(metadata)).toEqual([]);
    expect(validateDatasetMetadata(bad)).toHaveLength(3);
    expect(benchmarkSalary("synthetic", query, [provider(40, bad)]).status).toBe("invalid-dataset");
  });
});

describe("user-supplied range", () => {
  const compare = (offer: number, low = 1_200_000, high = 1_800_000) => compareWithRange({ offer, low, high });

  it("gives position and gaps", () => {
    const r = compare(1_400_000);
    expect(r.ok && r.comparison).toMatchObject({
      position: "within",
      midpoint: 1_500_000,
      gapToLow: 200_000,
      gapToMidpoint: -100_000,
      gapToHigh: -400_000,
    });
    // (14 - 12) / 6 = 33.33%.
    expect(r.ok && r.comparison.positionPercent).toBeCloseTo(33.333, 2);
  });

  it("handles outside, boundary and single-point ranges", () => {
    const below = compare(1_000_000);
    expect(below.ok && below.comparison.position).toBe("below");
    expect(below.ok && below.comparison.positionPercent).toBeCloseTo(-33.333, 2);
    const above = compare(2_000_000);
    expect(above.ok && above.comparison.position).toBe("above");
    const top = compare(1_800_000);
    expect(top.ok && [top.comparison.position, top.comparison.positionPercent]).toEqual(["within", 100]);
    const point = compare(1_000_000, 1_000_000, 1_000_000);
    expect(point.ok && point.comparison.positionPercent).toBeNull();
  });

  it("rejects zero, negative and reversed input", () => {
    expect(compare(0).ok).toBe(false);
    expect(compare(-1).ok).toBe(false);
    expect(compare(100, 200, 100).ok).toBe(false);
  });
});

describe("affordability", () => {
  const input = { annualCtc: 1_200_000, monthlyExpenses: 50_000, regime: "new" as const };

  it("matches a hand calculation", () => {
    // Basic 40% = 4,80,000. Employer PF 3,000 × 12 = 36,000. Gratuity 4,80,000 × 15/26/12 = 23,076.92.
    // Fixed gross = 11,40,923.08; taxable 10,65,923 → new-regime rebate, tax 0.
    // Monthly: 95,076.92 − 3,000 PF − 208.33 PT = 91,868.59.
    const r = checkAffordability(input);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.result.monthlyTakeHome).toBeCloseTo(91_868.59, 1);
    expect(r.result.monthlySurplus).toBeCloseTo(41_868.59, 1);
    expect(r.result.expenseShare).toBeCloseTo(54.43, 1);
    expect(r.result.status).toBe("surplus");
    expect(r.result.variableNetAtTarget).toBe(0);
  });

  it("reports a shortfall and keeps variable pay out of monthly take-home", () => {
    const short = checkAffordability({ ...input, monthlyExpenses: 100_000 });
    expect(short.ok && short.result.status).toBe("shortfall");
    const variable = checkAffordability({ ...input, variableTarget: 100_000 });
    expect(variable.ok && variable.result.variableNetAtTarget).toBeCloseTo(100_000, 0);
    expect(variable.ok && variable.result.monthlyTakeHome).toBeLessThan(91_868);
  });

  it("validates input and copes with very high values", () => {
    expect(checkAffordability({ ...input, annualCtc: 0 }).ok).toBe(false);
    expect(checkAffordability({ ...input, monthlyExpenses: -1 }).ok).toBe(false);
    expect(checkAffordability({ ...input, variableTarget: 1_200_000 }).ok).toBe(false);
    expect(checkAffordability({ ...input, basic: 1_300_000 }).ok).toBe(false);
    const huge = checkAffordability({ ...input, annualCtc: 10_000_000_000 });
    expect(huge.ok && Number.isFinite(huge.result.monthlyTakeHome)).toBe(true);
    const zeroExpenses = checkAffordability({ ...input, monthlyExpenses: 0 });
    expect(zeroExpenses.ok && zeroExpenses.result.expenseShare).toBe(0);
  });
});

function parsedQuarter() {
  const now = new Date();
  return `${now.getUTCFullYear()}-Q${Math.floor(now.getUTCMonth() / 3) + 1}`;
}

describe("future survey design", () => {
  const contribution = {
    consent: true,
    annualFixedPay: 1_200_000,
    annualVariablePay: 200_000,
    yearsExperience: 5,
    industry: "it-software",
    role: "engineering",
    region: "south",
    workArrangement: "hybrid",
    lastHikePercent: 22,
  };

  it("keeps only bands and categories", () => {
    // Total 14L; variable 2/14 = 14.3%.
    expect(validateSurveyContribution(contribution)).toEqual({
      ok: true,
      record: {
        consentVersion: "draft-1",
        salaryBand: "10L-15L",
        fixedPayBand: "10L-15L",
        variablePayBand: "under-3L",
        variableShareBand: "10-to-20",
        experienceBand: "5-7",
        industry: "it-software",
        role: "engineering",
        region: "south",
        city: "not-reported",
        workArrangement: "hybrid",
        ageBand: "not-reported",
        hikeBand: "20-to-35",
        jobSwitchHikeBand: "not-reported",
        submissionQuarter: parsedQuarter(),
      },
    });
  });

  it("requires explicit consent", () => {
    for (const consent of [false, undefined, "true", 1]) {
      expect(validateSurveyContribution({ ...contribution, consent })).toEqual({
        ok: false,
        errors: ["Explicit consent is required."],
      });
    }
  });

  it("rejects identity fields, negative amounts and unknown categories", () => {
    for (const key of ["name", "employer", "pan", "aadhaar", "dob"]) {
      const result = validateSurveyContribution({ ...contribution, [key]: "secret-value" });
      expect(result.ok).toBe(false);
      expect(JSON.stringify(result)).not.toContain("secret-value");
    }
    expect(validateSurveyContribution({ ...contribution, annualFixedPay: -5 }).ok).toBe(false);
    expect(validateSurveyContribution({ ...contribution, annualFixedPay: 0 }).ok).toBe(false);
    expect(validateSurveyContribution({ ...contribution, industry: "Acme Ltd" }).ok).toBe(false);
  });

  it("buckets at the boundaries", () => {
    expect([salaryBand(299_999), salaryBand(300_000), salaryBand(6_000_000)]).toEqual(["under-3L", "3L-6L", "60L-plus"]);
    expect([experienceBand(0), experienceBand(2), experienceBand(16)]).toEqual(["0-1", "2-4", "16-plus"]);
    expect([variableShareBand(100, 0), variableShareBand(90, 10), variableShareBand(50, 50)]).toEqual([
      "all-fixed",
      "up-to-10",
      "over-35",
    ]);
    expect([hikeBand(null), hikeBand(-1), hikeBand(0), hikeBand(35)]).toEqual([
      "not-reported",
      "pay-cut",
      "0-to-5",
      "35-plus",
    ]);
  });

  it("publishes only groups of at least 30 and no total", () => {
    const parsed = validateSurveyContribution(contribution);
    if (!parsed.ok) throw new Error("fixture invalid");
    const other: SurveyRecord = { ...parsed.record, role: "other" };
    const records = [...Array<SurveyRecord>(30).fill(parsed.record), ...Array<SurveyRecord>(29).fill(other)];
    expect(summariseSurvey(records, ["role"])).toEqual({
      groups: [{ key: { role: "engineering" }, count: 30 }],
      hasSuppressedGroups: true,
    });
  });
});
