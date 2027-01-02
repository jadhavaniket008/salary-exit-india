/**
 * Regression tests for the December 2026 financial audit
 * (docs/salaryexit-v2/17-financial-audit.md). Every expected figure is worked by
 * hand in the comment above it, from Tax Year 2026–27 official rates:
 * https://wm.incometaxindia.gov.in/w/%E2%80%8Btax-rates-2
 */
import { describe, expect, it } from "vitest";
import { computeCtcToInHand } from "@/lib/calculators/ctc-to-inhand";
import { computeSalaryBreakdown } from "@/lib/calculators/salary-breakdown";
import { compareTaxRegimes } from "@/lib/calculators/tax-regime-comparison";
import { computeRequiredCtcForInHand } from "@/lib/calculators/reverse-salary";
import { smallestAmountMeeting } from "@/lib/calculators/search";

const inHand = (gross: number, regime: "old" | "new" = "new") =>
  computeCtcToInHand({
    annualGrossSalary: gross,
    basicAndDaAnnual: gross * 0.45,
    regime,
    metroCity: false,
    professionalTaxAnnual: 2_500,
  });

describe("surcharge above ₹50 lakh taxable income", () => {
  it("adds 10% surcharge at ₹60 lakh gross (was ₹14,11,800)", () => {
    // Taxable 60,00,000 - 75,000 = 59,25,000.
    // Slab tax: 20,000 + 40,000 + 60,000 + 80,000 + 1,00,000 + 30% of 35,25,000 = 13,57,500.
    // Surcharge 10% = 1,35,750. Cess 4% of 14,93,250 = 59,730. Total 15,52,980.
    const out = inHand(60_00_000);
    expect(out.estimatedTotalTaxAnnual).toBeCloseTo(15_52_980, 6);
    expect(out.warnings.join(" ")).toContain("surcharge");
  });

  it("applies surcharge marginal relief just above ₹50 lakh", () => {
    // Taxable 50,10,000. Slab tax 10,83,000; full 10% surcharge would be 1,08,300.
    // Ceiling = tax at 50,00,000 (10,80,000) + 10,000 = 10,90,000, so surcharge is 7,000.
    // Total 10,90,000 × 1.04 = 11,33,600.
    expect(inHand(50_85_000).estimatedTotalTaxAnnual).toBeCloseTo(11_33_600, 6);
  });

  it("uses 15% above ₹1 crore and shows it as its own breakdown line", () => {
    // Taxable 1,49,25,000. Slab tax 3,00,000 + 30% of 1,25,25,000 = 40,57,500.
    // Surcharge 15% = 6,08,625. Total 46,66,125 × 1.04 = 48,52,770.
    const out = computeSalaryBreakdown({
      annualGrossSalary: 1_50_00_000,
      regime: "new",
      metroCity: false,
      professionalTaxAnnual: 2_500,
    });
    expect(out.totalTaxAnnual).toBeCloseTo(48_52_770, 6);
    expect(out.breakdownLines?.find((l) => l.label.startsWith("Surcharge"))?.amountAnnual).toBeCloseTo(
      6_08_625,
      6
    );
  });

  it("applies 37% in the old regime but caps the new regime at 25% above ₹5 crore", () => {
    // Old: taxable 6,00,00,000 - 50,000 = 5,99,50,000. Slab tax 1,12,500 + 30% of 5,89,50,000
    // = 1,77,97,500. Surcharge 37% = 65,85,075. Total 2,43,82,575 × 1.04 = 2,53,57,878.
    // New: taxable 5,99,25,000. Slab tax 3,00,000 + 30% of 5,75,25,000 = 1,75,57,500.
    // Surcharge 25% = 43,89,375. Total 2,19,46,875 × 1.04 = 2,28,24,750.
    const out = compareTaxRegimes({ annualGrossSalary: 6_00_00_000 });
    expect(out.oldRegime.totalTaxAnnual).toBeCloseTo(2_53_57_878, 4);
    expect(out.newRegime.totalTaxAnnual).toBeCloseTo(2_28_24_750, 4);
  });
});

describe("professional tax is deductible in the old regime only", () => {
  // Income-tax Act, 2025, section 19(1) Table Sl. 1; not allowed under section 202.
  it("reduces old-regime tax in the breakdown (was ₹1,63,800)", () => {
    // Taxable 12,00,000 - 50,000 - 2,500 = 11,47,500.
    // Tax 1,12,500 + 30% of 1,47,500 = 1,56,750; × 1.04 = 1,63,020.
    const out = computeSalaryBreakdown({
      annualGrossSalary: 12_00_000,
      regime: "old",
      metroCity: false,
      professionalTaxAnnual: 2_500,
    });
    expect(out.taxableIncomeAnnual).toBe(11_47_500);
    expect(out.totalTaxAnnual).toBeCloseTo(1_63_020, 6);
  });

  it("is applied by the regime comparison when supplied", () => {
    // Same figures as above; the new regime ignores professional tax: 0 tax at ₹12L gross.
    const out = compareTaxRegimes({ annualGrossSalary: 12_00_000, professionalTaxAnnual: 2_500 });
    expect(out.oldRegime.totalTaxAnnual).toBeCloseTo(1_63_020, 6);
    expect(out.newRegime.totalTaxAnnual).toBe(0);
  });
});

describe("reverse salary returns the smallest gross that meets the target", () => {
  it("does not jump past the dip above the rebate limit (₹1,03,000 a month)", () => {
    // Zero tax up to ₹12,75,000 gross, capped PF ₹36,000 and PT ₹2,500 a year:
    // 1,03,000 × 12 + 36,000 + 2,500 = 12,74,500.
    // Above ₹12,75,000 take-home falls 4 paise per rupee, and only regains
    // ₹1,03,000 near ₹13,48,000, which the old binary search could return.
    const out = computeRequiredCtcForInHand({
      desiredMonthlyInHand: 1_03_000,
      regime: "new",
      professionalTaxAnnual: 2_500,
      basicDaShareOfGross: 0.45,
      employerCostShareOfCtc: 0.1,
    });
    expect(out.requiredAnnualGross).toBe(12_74_500);
    expect(out.achievedMonthlyInHand).toBeCloseTo(1_03_000, 2);
  });

  it("finds the first crossing when take-home drops at a threshold", () => {
    // f(x) = x up to 1,000,000 and x - 20,000 above it: 990,000 is first met at 990,000,
    // not at 1,010,000.
    const f = (x: number) => (x <= 1_000_000 ? x : x - 20_000);
    expect(smallestAmountMeeting(f, 990_000)).toBe(990_000);
    expect(smallestAmountMeeting(f, 1_000_000)).toBe(1_000_000);
    expect(smallestAmountMeeting(f, 2_000_000_000)).toBeNull();
  });
});
