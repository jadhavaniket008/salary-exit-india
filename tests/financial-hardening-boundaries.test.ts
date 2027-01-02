import { describe, expect, it } from "vitest";
import { computeLiabilityOnTaxableIncome } from "@/lib/financial/tax/liability";
import { compareTaxRegimes } from "@/lib/calculators/tax-regime-comparison";
import { computeGratuity } from "@/lib/calculators/gratuity";
import { computeHraExemption } from "@/lib/calculators/hra";
import { computeProfessionalTax } from "@/lib/calculators/professional-tax";
import { compareWithPublishedMean } from "@/lib/financial/benchmarking/compare";
import type { AggregateRecord } from "@/lib/financial/benchmarking/aggregates";

describe("senior and super-senior old-regime slabs", () => {
  it("keeps senior taxable income of ₹3,00,000 at nil slab tax", () => {
    const r = computeLiabilityOnTaxableIncome("old", 300_000, undefined, "senior");
    expect(r.slabTax).toBe(0);
    expect(r.total).toBe(0);
  });

  it("taxes the rupee above ₹3,00,000 for a senior at 5%", () => {
    const r = computeLiabilityOnTaxableIncome("old", 300_001, undefined, "senior");
    expect(r.slabTax).toBeCloseTo(0.05, 5);
  });

  it("keeps super-senior taxable income of ₹5,00,000 at nil after rebate", () => {
    const r = computeLiabilityOnTaxableIncome("old", 500_000, undefined, "superSenior");
    expect(r.slabTax).toBe(0);
    expect(r.total).toBe(0);
  });

  it("taxes the rupee above ₹5,00,000 for a super-senior at 20%", () => {
    const r = computeLiabilityOnTaxableIncome("old", 500_001, undefined, "superSenior");
    expect(r.slabTax).toBeCloseTo(0.2, 5);
  });

  it("does not change new-regime tax by age", () => {
    const under = computeLiabilityOnTaxableIncome("new", 900_000, undefined, "under60");
    const senior = computeLiabilityOnTaxableIncome("new", 900_000, undefined, "senior");
    expect(senior.total).toBe(under.total);
  });

  it("uses senior slabs in the regime comparison", () => {
    const under = compareTaxRegimes({ annualGrossSalary: 600_000, ageBand: "under60" });
    const senior = compareTaxRegimes({ annualGrossSalary: 600_000, ageBand: "senior" });
    expect(senior.oldRegime.totalTaxAnnual).toBeLessThan(under.oldRegime.totalTaxAnnual);
  });
});

describe("rebate and marginal relief boundaries", () => {
  it("gives a full old-regime rebate at ₹5,00,000 taxable and none at ₹5,00,001", () => {
    const at = computeLiabilityOnTaxableIncome("old", 500_000);
    const above = computeLiabilityOnTaxableIncome("old", 500_001);
    expect(at.total).toBe(0);
    expect(above.rebate).toBe(0);
    expect(above.total).toBeGreaterThan(0);
  });

  it("gives a full new-regime rebate at ₹12,00,000 and caps tax at the excess just above it", () => {
    expect(computeLiabilityOnTaxableIncome("new", 1_200_000).total).toBe(0);
    expect(computeLiabilityOnTaxableIncome("new", 1_200_001).total).toBeCloseTo(1.04, 5);
  });
});

describe("HRA 50% cities by tax year", () => {
  const base = {
    basicAnnual: 600_000,
    dearnessAllowanceAnnual: 0,
    hraReceivedAnnual: 400_000,
    rentPaidAnnual: 400_000,
    metroCity: true,
  };

  it("uses 50% for Hyderabad in Tax Year 2026-27", () => {
    const out = computeHraExemption({ ...base, city: "hyderabad", taxYear: "ty2026_27" });
    expect(out.testSalaryPercentCap).toBe(300_000);
  });

  it("uses 40% for Hyderabad up to AY 2026-27", () => {
    const out = computeHraExemption({ ...base, city: "hyderabad", taxYear: "upToAy2026_27" });
    expect(out.testSalaryPercentCap).toBe(240_000);
  });

  it("keeps Mumbai at 50% in both periods", () => {
    expect(computeHraExemption({ ...base, city: "mumbai", taxYear: "upToAy2026_27" }).testSalaryPercentCap).toBe(300_000);
    expect(computeHraExemption({ ...base, city: "bengaluru", taxYear: "ty2026_27" }).testSalaryPercentCap).toBe(300_000);
  });
});

describe("professional tax boundary slabs", () => {
  it("applies Maharashtra men's and women's thresholds", () => {
    expect(computeProfessionalTax({ state: "MH", monthlySalary: 7_500, gender: "male" })).toMatchObject({ status: "ok", monthly: 0 });
    expect(computeProfessionalTax({ state: "MH", monthlySalary: 7_501, gender: "male" })).toMatchObject({ status: "ok", monthly: 175 });
    expect(computeProfessionalTax({ state: "MH", monthlySalary: 10_001, gender: "male" })).toMatchObject({ status: "ok", annual: 2_500 });
    expect(computeProfessionalTax({ state: "MH", monthlySalary: 25_000, gender: "female" })).toMatchObject({ status: "ok", monthly: 0 });
    expect(computeProfessionalTax({ state: "MH", monthlySalary: 25_001, gender: "female" })).toMatchObject({ status: "ok", annual: 2_500 });
  });

  it("applies the Karnataka ₹25,000 threshold and February ₹300", () => {
    expect(computeProfessionalTax({ state: "KA", monthlySalary: 24_999 })).toMatchObject({ status: "ok", monthly: 0, annual: 0 });
    expect(computeProfessionalTax({ state: "KA", monthlySalary: 25_000 })).toMatchObject({ status: "ok", monthly: 200, annual: 2_500 });
  });

  it("applies Telangana, Haryana, Chennai and post-October West Bengal schedules", () => {
    expect(computeProfessionalTax({ state: "TG", monthlySalary: 15_000 })).toMatchObject({ status: "ok", monthly: 0 });
    expect(computeProfessionalTax({ state: "TG", monthlySalary: 15_001 })).toMatchObject({ status: "ok", monthly: 150 });
    expect(computeProfessionalTax({ state: "TG", monthlySalary: 20_001 })).toMatchObject({ status: "ok", monthly: 200, annual: 2_400 });
    expect(computeProfessionalTax({ state: "HR", monthlySalary: 80_000 })).toMatchObject({ status: "ok", annual: 0 });
    expect(computeProfessionalTax({ state: "TN-CHN", monthlySalary: 3_500 })).toMatchObject({ status: "ok", annual: 0 });
    expect(computeProfessionalTax({ state: "TN-CHN", monthlySalary: 20_000 })).toMatchObject({ status: "ok", annual: 2_500 });
    expect(computeProfessionalTax({ state: "WB", monthlySalary: 20_000, asOf: "2027-01-01" })).toMatchObject({ status: "ok", monthly: 0 });
    expect(computeProfessionalTax({ state: "WB", monthlySalary: 20_001, asOf: "2027-01-01" })).toMatchObject({ status: "ok", monthly: 100 });
    expect(computeProfessionalTax({ state: "WB", monthlySalary: 100_001, asOf: "2027-01-01" })).toMatchObject({ status: "ok", monthly: 208 });
  });

  it("refuses to invent professional tax for unlisted states or pre-October West Bengal", () => {
    expect(computeProfessionalTax({ state: "OTHER", monthlySalary: 50_000 }).status).toBe("unmodelled");
    expect(computeProfessionalTax({ state: "WB", monthlySalary: 50_000, asOf: "2026-09-30" }).status).toBe("unmodelled");
  });
});

describe("gratuity remaining boundaries", () => {
  it("does not round a part-year of exactly six months", () => {
    const out = computeGratuity({ lastDrawnMonthlySalary: 26_000, yearsOfService: 5.5, coveredUnderGratuityAct: true });
    expect(out.gratuityAmount).toBeCloseTo((15 / 26) * 26_000 * 5, 5);
  });

  it("treats government gratuity as fully exempt", () => {
    const out = computeGratuity({
      lastDrawnMonthlySalary: 100_000,
      yearsOfService: 20,
      coveredUnderGratuityAct: false,
      governmentEmployee: true,
    });
    expect(out.exemptGratuityEstimate).toBe(out.gratuityAmount);
    expect(out.taxableGratuityEstimate).toBe(0);
  });
});

describe("benchmark methodology", () => {
  const meanRecord: AggregateRecord = {
    id: "test-mean",
    source: "MoSPI PLFS",
    sourceUrl: "https://www.mospi.gov.in",
    sourceTable: "Table 38",
    referenceYear: 2025,
    measurementPeriod: "calendar year 2025",
    population: "regular wage/salaried",
    earningsDefinition: "monthly-reported-earnings",
    currency: "INR",
    statisticType: "mean",
    value: 22_698.65,
    geography: "IN",
    sex: "person",
    sampleSize: 123_782,
    effectiveSampleSize: 123_782,
    weightingMethodology: "published survey weights",
    licenceStatus: "permitted-category-a",
    verificationStatus: "verified",
    lastReviewedDate: "2027-01-01",
    limitations: ["Average, not a percentile"],
  };

  it("refuses to compare take-home with a published monthly average", () => {
    const result = compareWithPublishedMean({
      userValue: 50_000,
      userMeasure: "monthly-take-home",
      reference: meanRecord,
      asOf: "2027-01-01",
    });
    expect(result.status).toBe("incompatible-measure");
  });

  it("describes a mean comparison without calling it a percentile", () => {
    const result = compareWithPublishedMean({
      userValue: 45_397.3,
      userMeasure: "monthly-reported-earnings",
      reference: meanRecord,
      asOf: "2027-01-01",
    });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.interpretation).toMatch(/not a percentile/i);
    }
  });
});
