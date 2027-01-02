import { describe, expect, it } from "vitest";
import {
  analyseHike,
  buildPackage,
  currentTaxYearImpact,
  realGrowthPercent,
  requiredHike,
  revisedFromPercent,
  type HikeAssumptions,
} from "@/lib/financial/hike/analysis";
import { HIKE_SCENARIOS, getHikeScenario } from "@/lib/financial/hike/scenarios";

// Hand-computed with Tax Year 2026–27 new-regime slabs, ₹75,000 standard deduction, 4% cess.
const gross: HikeAssumptions = {
  basis: "gross",
  regime: "new",
  pfMode: "none",
  professionalTax: 0,
  expectedPayoutPercent: 100,
  inflationPercent: 5,
};
const side = (annualAmount: number, variableTarget = 0) => ({ annualAmount, variableTarget });

describe("analyseHike", () => {
  it("computes a ₹12L → ₹18L gross hike", () => {
    const r = analyseHike({ current: side(1_200_000), revised: side(1_800_000), assumptions: gross });
    // ₹12L: taxable 11.25L is fully rebated. ₹18L: taxable 17.25L → 145,000 + cess = 150,800.
    expect(r.current.monthlyTakeHome).toBeCloseTo(100_000, 2);
    expect(r.revised.monthlyTakeHome).toBeCloseTo(137_433.33, 2);
    expect(r.ctcChangePercent).toBeCloseTo(50, 6);
    expect(r.inHandHikePercent).toBeCloseTo(37.4333, 3);
    expect(r.realInHandGrowthPercent).toBeCloseTo(30.8889, 3);
    expect(r.incrementalAnnualTax).toBeCloseTo(150_800, 2);
    expect(r.breakEven).toEqual({ kind: "not-needed" });
  });

  it("separates expenses, one-time bonuses and costs", () => {
    const r = analyseHike({
      current: side(1_200_000),
      revised: side(1_800_000),
      assumptions: gross,
      extras: { rentChange: 10_000, joiningBonus: 100_000, relocationCost: 60_000 },
    });
    expect(r.monthlySurplusChange).toBeCloseTo(27_433.33, 2);
    expect(r.recurringAnnualBenefit).toBeCloseTo(329_200, 2);
    expect(r.oneTime.bonusTax).toBeCloseTo(20_800, 2);
    expect(r.oneTime.net).toBeCloseTo(19_200, 2);
    expect(r.firstYearBenefit).toBeCloseTo(348_400, 2);
  });

  it("reports months to recover a net one-time cost", () => {
    const r = analyseHike({
      current: side(1_200_000),
      revised: side(1_800_000),
      assumptions: gross,
      extras: { rentChange: 10_000, noticeBuyout: 200_000 },
    });
    expect(r.breakEven).toEqual({ kind: "months", months: 8 });
  });

  it("shows variable pay scenarios and never puts variable pay in monthly take-home", () => {
    const r = analyseHike({ current: side(1_200_000), revised: side(1_800_000, 300_000), assumptions: gross });
    expect(r.revised.monthlyTakeHome).toBeCloseTo(116_875, 2);
    expect(r.scenarios.map((s) => s.payoutPercent)).toEqual([0, 100]);
    expect(r.scenarios[0].revised.annualCash).toBeCloseTo(1_402_500, 2);
    expect(r.scenarios[1].revised.variableNet).toBeCloseTo(246_700, 2);
    expect(r.scenarios[1].revised.annualCash).toBeCloseTo(1_649_200, 2);
  });

  it("handles a zero hike", () => {
    const r = analyseHike({ current: side(1_800_000), revised: side(1_800_000), assumptions: gross });
    expect(r.monthlyTakeHomeChange).toBe(0);
    expect(r.ctcChangePercent).toBe(0);
    expect(r.realInHandGrowthPercent).toBeCloseTo(-4.7619, 3);
  });

  it("handles a pay cut", () => {
    const r = analyseHike({ current: side(1_800_000), revised: side(1_200_000), assumptions: gross });
    expect(r.monthlyTakeHomeChange).toBeCloseTo(-37_433.33, 2);
    expect(r.insights[0]).toContain("decreased");
  });

  it("does not divide by zero when there is no current pay", () => {
    const r = analyseHike({ current: side(0), revised: side(1_200_000), assumptions: gross });
    expect(r.ctcChangePercent).toBeNull();
    expect(r.inHandHikePercent).toBeNull();
    expect(r.realInHandGrowthPercent).toBeNull();
  });
});

describe("required hike and helpers", () => {
  it("finds the gross needed for ₹10,000 more a month", () => {
    const r = requiredHike({ current: side(1_200_000), assumptions: gross, extraMonthlySavings: 10_000 });
    // G − 1.04 × (60,000 + 15% × (G − 12,75,000)) = 13,20,000 → G = 14,02,251.18
    expect(r.requiredAmount).toBe(1_402_252);
    expect(r.requiredHikePercent).toBeCloseTo(16.854, 2);
  });

  it("returns the smallest gross when take-home dips above the rebate threshold", () => {
    // ₹12,74,400 is fully rebated; higher amounts meet, miss and meet the target again.
    const r = requiredHike({ current: side(1_200_000), assumptions: gross, extraMonthlySavings: 6_200 });
    expect(r.requiredAmount).toBe(1_274_400);
  });

  it("uses the compounding formula for real growth", () => {
    expect(realGrowthPercent(10, 6)).toBeCloseTo(3.7736, 3);
    expect(realGrowthPercent(null, 6)).toBeNull();
  });

  it("applies a percentage and never goes negative", () => {
    expect(revisedFromPercent(1_200_000, 12.5)).toBe(1_350_000);
    expect(revisedFromPercent(1_200_000, -150)).toBe(0);
  });

  it("blends a mid-year revision across April–March", () => {
    const r = currentTaxYearImpact(side(1_200_000), side(1_800_000), gross, 10);
    expect(r.monthsOnRevised).toBe(6);
    // Blended ₹15L: tax 97,500 → 14,02,500 take-home, versus 12,00,000.
    expect(r.extraFixedTakeHome).toBeCloseTo(202_500, 2);
  });

  it("estimates fixed pay inside CTC by removing gratuity accrual", () => {
    const pkg = buildPackage(side(1_200_000), { ...gross, basis: "ctc" });
    expect(pkg.fixedGross).toBeCloseTo(1_176_923.08, 2);
    expect(pkg.basic).toBeCloseTo(480_000, 2);
  });
});

describe("predefined scenarios", () => {
  it("are all computable and look up by id only", () => {
    for (const s of HIKE_SCENARIOS) {
      expect(s.title.startsWith("Illustrative")).toBe(true);
      expect(getHikeScenario(s.id)).toBe(s);
    }
    expect(getHikeScenario("../../etc")).toBeUndefined();
  });
});
