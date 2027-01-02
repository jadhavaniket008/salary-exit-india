import { describe, expect, it } from "vitest";
import { compareEpfCeiling } from "@/lib/financial/regulatory/epf-change";
import {
  buildHypotheticalRuleSet,
  compareBudget,
  enactedHypothesis,
  BUDGET_EXAMPLE,
  ENACTED_RULE_SET,
  RULE_SETS,
  type BudgetProfile,
  type TaxRuleSet,
} from "@/lib/financial/regulatory/budget";
import {
  addMonths,
  computeEquity,
  isLongTerm,
  EQUITY_EXAMPLE,
  type EquityInput,
} from "@/lib/financial/regulatory/equity";
import { formReader, isIsoDate } from "@/lib/financial/regulatory/form";
import {
  gratuityForService,
  simulateLabourCode,
  wageTest,
  LABOUR_CODE_EXAMPLE,
  type WageParts,
} from "@/lib/financial/regulatory/labour-code";
import { evaluateStructures, usefulHra, STRUCTURE_EXAMPLE } from "@/lib/financial/regulatory/structure";

/* ------------------------------------------------------------------ Labour code */

const faqParts: WageParts = {
  basicDa: 20_000,
  hra: 25_000,
  conveyance: 15_000,
  specialExpense: 0,
  otherAllowances: 0,
  statutoryBonus: 0,
  overtime: 0,
  commission: 0,
};

describe("labour code wage test", () => {
  it("reproduces the 30 December 2025 FAQ example when gratuity is counted", () => {
    // total 20,000 + 40,000 + 16,000 = 76,000; limit 38,000; add back 2,000.
    const t = wageTest(faqParts, 0, 16_000, "include");
    expect(t.totalRemuneration).toBe(76_000);
    expect(t.addBack).toBe(2_000);
    expect(t.wages).toBe(22_000);
  });

  it("gives a different figure under the 16 March 2026 reading", () => {
    // total 60,000; limit 30,000; add back 10,000.
    const t = wageTest(faqParts, 0, 16_000, "exclude");
    expect(t.totalRemuneration).toBe(60_000);
    expect(t.wages).toBe(30_000);
  });

  it("adds nothing back at exactly 50% and handles zero", () => {
    const even = { ...faqParts, basicDa: 10_000, hra: 10_000, conveyance: 0 };
    expect(wageTest(even, 0, 0, "exclude").addBack).toBe(0);
    const zero = { ...faqParts, basicDa: 0, hra: 0, conveyance: 0 };
    expect(wageTest(zero, 0, 0, "exclude").wages).toBe(0);
  });

  it("treats a general allowance as wages", () => {
    const t = wageTest({ ...faqParts, hra: 0, conveyance: 0, otherAllowances: 40_000 }, 0, 0, "exclude");
    expect(t.addBack).toBe(0);
    expect(t.wages).toBe(60_000);
  });

  it("applies completed-year, fixed-term and cap rules to gratuity", () => {
    expect(gratuityForService(26_000, 4.9, false).eligible).toBe(false);
    // 7.5 years is not "in excess of six months": 7 years → 15,000 × 7.
    expect(gratuityForService(26_000, 7.5, false).amount).toBeCloseTo(105_000, 6);
    expect(gratuityForService(26_000, 7.51, false).amount).toBeCloseTo(120_000, 6);
    // Fixed term, pro rata: 15,000 × 1.5.
    expect(gratuityForService(26_000, 1.5, true).amount).toBeCloseTo(22_500, 6);
    expect(gratuityForService(26_000, 0.9, true).eligible).toBe(false);
    const huge = gratuityForService(500_000, 20, false);
    expect(huge.amount).toBe(2_000_000);
    expect(huge.cappedAt20Lakh).toBe(true);
  });

  it("works the illustrative salary by hand with CTC held", () => {
    // Employer PF 2,400. Excluded 20,000 + 8,000 + 2,400 = 30,400; total 50,400;
    // limit 25,200; add back 5,200; wages 25,200.
    const r = simulateLabourCode(LABOUR_CODE_EXAMPLE);
    expect(r.test.addBack).toBeCloseTo(5_200, 6);
    expect(r.test.wages).toBeCloseTo(25_200, 6);
    const [today, gratuity, both] = r.scenarios;
    expect(today.employeePf).toBe(2_400);
    expect(both.employeePf).toBe(3_000);
    // 15/26 × wage × 6 years.
    expect(today.gratuityAtService.amount).toBeCloseTo(69_230.77, 2);
    expect(gratuity.gratuityAtService.amount).toBeCloseTo(87_230.77, 2);
    // 48,000 − 2,400 − 200; then less 250 provision; then less 600 PF and 600 more PF deducted.
    expect(today.monthlyTakeHome).toBeCloseTo(45_400, 6);
    expect(gratuity.monthlyTakeHome).toBeCloseTo(45_150, 6);
    expect(both.monthlyTakeHome).toBeCloseTo(43_950, 6);
    // 48,000 + 2,400 + 961.54 in every column.
    for (const s of r.scenarios) expect(s.monthlyEmployerCost).toBeCloseTo(51_361.54, 2);
  });

  it("raises employer cost instead when the employer pays extra", () => {
    const [, , both] = simulateLabourCode({ ...LABOUR_CODE_EXAMPLE, costMode: "employer-pays" }).scenarios;
    expect(both.monthlyTakeHome).toBeCloseTo(44_800, 6);
    expect(both.monthlyEmployerCost).toBeCloseTo(52_211.54, 2);
  });
});

/* ------------------------------------------------------------------ EPF change */

describe("EPF ceiling change", () => {
  it("compares ₹15,000 and ₹25,000 for an existing member", () => {
    // 5 × 1,800 + (1,800 × 16/30 + 3,000 × 14/30 = 2,360) + 6 × 3,000 = 29,360.
    const c = compareEpfCeiling({ pfWageMonthly: 30_000, applyCeiling: true, membership: "existing" });
    expect(c.historical).toEqual({ monthly: 1_800, taxYear: 21_600 });
    expect(c.transition).toEqual({ aprilToAugustMonthly: 1_800, september: 2_360, octoberToMarchMonthly: 3_000, taxYear: 29_360 });
    expect(c.current.taxYear).toBe(36_000);
    expect(c.monthlyIncrease).toBe(1_200);
    expect(c.taxYearIncrease).toBe(7_760);
  });

  it("starts a newly covered member on 17 September", () => {
    // 2,400 × 14/30 = 1,120; plus 6 × 2,400.
    const c = compareEpfCeiling({ pfWageMonthly: 20_000, applyCeiling: true, membership: "new-from-2026-09-17" });
    expect(c.historical.taxYear).toBe(0);
    expect(c.transition.september).toBe(1_120);
    expect(c.transition.taxYear).toBe(15_520);
  });

  it("changes nothing on full wages, at the old ceiling, or at zero", () => {
    const full = compareEpfCeiling({ pfWageMonthly: 60_000, applyCeiling: false, membership: "existing" });
    expect(full.taxYearIncrease).toBe(0);
    expect(full.transition.taxYear).toBe(86_400);
    expect(compareEpfCeiling({ pfWageMonthly: 15_000, applyCeiling: true, membership: "existing" }).taxYearIncrease).toBe(0);
    expect(compareEpfCeiling({ pfWageMonthly: -5, applyCeiling: true, membership: "existing" }).transition.taxYear).toBe(0);
  });
});

/* ------------------------------------------------------------------ Budget */

const profile: BudgetProfile = {
  regime: "new",
  pfMode: "none",
  professionalTaxAnnual: 0,
  otherOldRegimeDeductions: 0,
};

function ruleSet(...args: Parameters<typeof buildHypotheticalRuleSet>): TaxRuleSet {
  const built = buildHypotheticalRuleSet(...args);
  if (!built.ok) throw new Error(built.error);
  return built.ruleSet;
}

describe("Budget what-if", () => {
  it("has exactly one rule set, and it is enacted", () => {
    expect(RULE_SETS).toEqual([ENACTED_RULE_SET]);
    expect(ENACTED_RULE_SET.status).toBe("enacted");
    expect(ruleSet("new", enactedHypothesis("new")).status).toBe("hypothetical");
  });

  it("works the illustrative what-if by hand", () => {
    // Enacted taxable 14,25,000: 20,000 + 40,000 + 33,750 = 93,750 → 97,500.
    // What-if taxable 14,00,000: 15,000 + 40,000 + 30,000 = 85,000 → 88,400.
    const r = compareBudget(1_500_000, 600_000, profile, ruleSet("new", BUDGET_EXAMPLE.hypothesis));
    expect(r.current.total).toBeCloseTo(97_500, 6);
    expect(r.revised.total).toBeCloseTo(88_400, 6);
    expect(r.monthlyChange).toBeCloseTo(9_100 / 12, 6);
    expect(r.current.monthlyTakeHome).toBeCloseTo(116_875, 6);
    expect(r.takeHomeChangePercent).toBeCloseTo((758.3333 / 116_875) * 100, 4);
  });

  it("shows no change while the hypothesis equals enacted rules, with marginal relief at ₹12 lakh", () => {
    // Taxable 12,10,000: tax 61,500, relief to the 10,000 excess, plus 4% cess.
    for (const regime of ["new", "old"] as const) {
      const r = compareBudget(1_285_000, 500_000, { ...profile, regime }, ruleSet(regime, enactedHypothesis(regime)));
      expect(r.monthlyChange).toBeCloseTo(0, 8);
      if (regime === "new") expect(r.current.total).toBeCloseTo(10_400, 6);
    }
  });

  it("applies a hypothetical rebate limit in both regimes", () => {
    const newSet = ruleSet("new", { ...enactedHypothesis("new"), rebateLimit: 1_500_000 });
    expect(compareBudget(1_500_000, 0, profile, newSet).revised.total).toBe(0);
    // Old regime taxable 9,50,000: 12,500 + 90,000 = 102,500 → 106,600 today.
    const oldSet = ruleSet("old", { ...enactedHypothesis("old"), rebateLimit: 1_000_000 });
    const r = compareBudget(1_000_000, 0, { ...profile, regime: "old" }, oldSet);
    expect(r.current.total).toBeCloseTo(106_600, 6);
    expect(r.revised.total).toBe(0);
  });

  it("handles zero and very high salaries", () => {
    const set = ruleSet("new", enactedHypothesis("new"));
    const zero = compareBudget(0, 0, profile, set);
    expect(zero.current.total).toBe(0);
    expect(zero.takeHomeChangePercent).toBeNull();
    // ₹10 crore: (300,000 + 29,257,500) × 1.25 × 1.04.
    expect(compareBudget(100_000_000, 0, profile, set).current.total).toBeCloseTo(38_424_750, 4);
  });

  it("rejects bands that do not rise and impossible rates", () => {
    const h = enactedHypothesis("new");
    expect(buildHypotheticalRuleSet("new", { ...h, limits: [800_000, 800_000, 1_200_000, 1_600_000, 2_000_000, 2_400_000] }).ok).toBe(false);
    expect(buildHypotheticalRuleSet("new", { ...h, ratesPercent: [0, 5, 10, 15, 20, 25, 101] }).ok).toBe(false);
    expect(buildHypotheticalRuleSet("new", { ...h, standardDeduction: -1 }).ok).toBe(false);
  });
});

/* ------------------------------------------------------------------ Structure */

describe("salary structure comparison", () => {
  const byId = (input = STRUCTURE_EXAMPLE) =>
    Object.fromEntries(evaluateStructures(input).map((s) => [s.id, s]));

  it("works the illustrative structure by hand", () => {
    const s = byId();
    // New: taxable 23,25,000 → 2,81,250 → 2,92,500. (24L − 36,000 − 2,92,500) / 12.
    expect(s["new-now"].annualTax).toBeCloseTo(292_500, 6);
    expect(s["new-now"].monthlyTakeHome).toBeCloseTo(172_625, 6);
    // 14% of 9,60,000 = 1,34,400; taxable 21,90,600 → 2,47,650 → 2,57,556.
    expect(s["new-nps"].employerNps).toBeCloseTo(134_400, 6);
    expect(s["new-nps"].annualTax).toBeCloseTo(257_556, 6);
    expect(s["new-nps"].monthlyTakeHome).toBeCloseTo(164_337, 6);
    expect(s["new-nps"].retirementSavings).toBeCloseTo(206_400, 6);
    // Old: HRA = 3,60,000 − 96,000; taxable 20,50,000 → 4,27,500 → 4,44,600.
    expect(s["old-now"].hraExemption).toBe(264_000);
    expect(s["old-now"].annualTax).toBeCloseTo(444_600, 6);
    expect(s["old-now"].monthlyTakeHome).toBeCloseTo(159_950, 6);
    // Old + NPS, private employer: deduction limited to 10% = 96,000; taxable 19,54,000.
    expect(s["old-arranged-nps"].annualTax).toBeCloseTo(414_648, 6);
    expect(s["old-arranged-nps"].monthlyTakeHome).toBeCloseTo(151_246, 6);
  });

  it("raises HRA and LTC only up to what is exempt, at the same pay", () => {
    const s = byId({ ...STRUCTURE_EXAMPLE, hraAnnual: 100_000, ltcFare: 60_000 });
    expect(usefulHra(STRUCTURE_EXAMPLE)).toBe(264_000);
    // Old now: taxable 22,14,000 → 4,76,700 → 4,95,768.
    expect(s["old-now"].annualTax).toBeCloseTo(495_768, 6);
    expect(s["old-arranged"].hra).toBe(264_000);
    expect(s["old-arranged"].ltcExemption).toBe(60_000);
    // 4,44,600 less 60,000 × 31.2%.
    expect(s["old-arranged"].annualTax).toBeCloseTo(425_880, 6);
    const used = byId({ ...STRUCTURE_EXAMPLE, ltcFare: 60_000, ltcJourneyAvailable: false });
    expect(used["old-arranged"].ltcExemption).toBe(0);
  });

  it("limits NPS to the special allowance and taxes retirals above ₹7.5 lakh", () => {
    const tight = byId({ ...STRUCTURE_EXAMPLE, grossAnnual: 2_100_000, basicDaAnnual: 2_000_000, hraAnnual: 0, rentAnnual: 0 });
    expect(tight["new-nps"].employerNps).toBe(100_000);
    expect(tight["new-nps"].npsLimited).toBe(true);
    // PF 7,20,000 + NPS 8,40,000 − 7,50,000.
    const high = byId({ ...STRUCTURE_EXAMPLE, grossAnnual: 10_000_000, basicDaAnnual: 6_000_000, pfMode: "full-basic" });
    expect(high["new-nps"].taxablePerquisite).toBeCloseTo(810_000, 6);
    expect(high["new-now"].taxablePerquisite).toBe(0);
  });

  it("returns zeros for no salary", () => {
    for (const s of evaluateStructures({ ...STRUCTURE_EXAMPLE, grossAnnual: 0 })) {
      expect(s.annualTax).toBe(0);
      expect(s.monthlyTakeHome).toBeCloseTo(0, 8);
    }
  });
});

/* ------------------------------------------------------------------ ESOP / RSU */

const rsu: EquityInput = {
  instrument: "rsu",
  shareType: "listed-india",
  shares: 1_000,
  exercisePrice: 0,
  fmv: 100,
  exerciseDate: "2025-01-01",
  salaryIncome: 3_075_000,
  regime: "new",
  otherOldRegimeDeductions: 0,
  sale: null,
};

const sell = (price: number, date: string, otherListedLtcg = 0) => ({ shares: 1_000, price, date, otherListedLtcg });

function computed(input: EquityInput) {
  const r = computeEquity(input);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r;
}

function saleTax(input: EquityInput): number {
  const sale = computed(input).sale;
  if (!sale || sale.status !== "computed") throw new Error("sale not computed");
  return sale.tax;
}

describe("ESOP and RSU", () => {
  it("taxes an exercise as extra salary and shows the cash needed", () => {
    // Taxable 20L → 2,08,000; with 4L perquisite 24L → 3,12,000.
    const r = computed(EQUITY_EXAMPLE);
    expect(r.exerciseCost).toBe(100_000);
    expect(r.perquisite).toEqual({ status: "computed", value: 400_000, tax: 104_000, cashNeeded: 204_000 });
    // Later-year listed long-term: (3,00,000 − 1,25,000) × 12.5% × 1.04.
    expect(saleTax(EQUITY_EXAMPLE)).toBeCloseTo(22_750, 6);
  });

  it("includes surcharge on an RSU vest and ignores any price", () => {
    // Taxable 60L → 15,78,720; 70L → 19,21,920.
    const r = computed({ ...rsu, shares: 200, fmv: 5_000, exercisePrice: 999, exerciseDate: "2026-05-01", salaryIncome: 6_075_000 });
    expect(r.exerciseCost).toBe(0);
    expect(r.perquisite.status).toBe("computed");
    if (r.perquisite.status === "computed") expect(r.perquisite.tax).toBeCloseTo(343_200, 4);
  });

  it("uses the holding periods, exclusive of the anniversary", () => {
    expect(addMonths("2024-02-29", 12)).toBe("2025-02-28");
    expect(isLongTerm("2026-05-01", "2027-05-01", "listed-india")).toBe(false);
    expect(isLongTerm("2026-05-01", "2027-05-02", "listed-india")).toBe(true);
    expect(isLongTerm("2024-05-01", "2026-05-01", "foreign")).toBe(false);
    expect(isLongTerm("2024-05-01", "2026-05-02", "unlisted-india")).toBe(true);
  });

  it("taxes each share type at its own rate", () => {
    // Listed short term: 1,00,000 × 20% × 1.04.
    expect(saleTax({ ...rsu, exerciseDate: "2026-04-10", salaryIncome: 2_075_000, sale: sell(200, "2026-12-01") })).toBeCloseTo(20_800, 6);
    // Foreign long term, no exemption: 4,00,000 × 12.5% × 1.04.
    expect(saleTax({ ...rsu, shareType: "foreign", exerciseDate: "2024-01-15", sale: sell(500, "2026-10-01") })).toBeCloseTo(52_000, 6);
    // Unlisted long term: 1,00,000 × 12.5% × 1.04.
    expect(saleTax({ ...rsu, shareType: "unlisted-india", exerciseDate: "2024-04-01", sale: sell(200, "2026-05-01") })).toBeCloseTo(13_000, 6);
    // Unlisted short term at the 25% slab: 1,00,000 × 25% × 1.04.
    expect(saleTax({ ...rsu, shareType: "unlisted-india", exerciseDate: "2025-10-01", salaryIncome: 2_075_000, sale: sell(200, "2026-05-01") })).toBeCloseTo(26_000, 6);
  });

  it("applies the ₹1.25 lakh exemption only to listed long-term gains", () => {
    // 25,000 exemption left: 1,75,000 × 12.5% × 1.04.
    expect(saleTax({ ...rsu, sale: sell(300, "2026-06-01", 100_000) })).toBeCloseTo(22_750, 6);
    // The rebate clears slab tax but not the gain: 75,000 × 12.5% × 1.04.
    expect(saleTax({ ...rsu, exerciseDate: "2026-05-01", salaryIncome: 800_000, sale: sell(300, "2027-06-01") })).toBeCloseTo(9_750, 6);
  });

  it("caps surcharge on gains at 15%", () => {
    // Below ₹1 crore: 46,875 × 1.10 × 1.04.
    expect(saleTax({ ...rsu, salaryIncome: 6_075_000, sale: sell(600, "2026-06-01") })).toBeCloseTo(53_625, 4);
    // Salary above ₹2 crore stays at 25%, the gain at 15%: 1,09,375 × 1.15 × 1.04.
    expect(saleTax({ ...rsu, salaryIncome: 30_075_000, sale: sell(1_100, "2026-06-01") })).toBeCloseTo(130_812.5, 3);
    // Crossing ₹2 crore only because of the gain keeps salary at 15%: 2,34,375 × 1.15 × 1.04.
    expect(saleTax({ ...rsu, salaryIncome: 19_075_000, sale: sell(2_100, "2026-06-01") })).toBeCloseTo(280_312.5, 3);
  });

  it("gives no figure where reliefs with capital gains are unverified", () => {
    const nearRebate = computed({ ...rsu, salaryIncome: 1_275_000, sale: sell(110, "2026-06-01") }).sale;
    expect(nearRebate?.status).toBe("unsupported");
    const nearSurcharge = computed({ ...rsu, salaryIncome: 5_025_000, sale: sell(200, "2026-06-01") }).sale;
    expect(nearSurcharge?.status).toBe("unsupported");
  });

  it("does not compute other years", () => {
    const old = computed({ ...rsu, sale: sell(200, "2026-03-31") });
    expect(old.perquisite.status).toBe("unsupported");
    expect(old.sale?.status).toBe("unsupported");
    expect(computed({ ...rsu, exerciseDate: "2027-04-01" }).perquisite.status).toBe("unsupported");
  });

  it("charges nothing on a loss or an underwater option", () => {
    expect(saleTax({ ...rsu, sale: sell(50, "2026-06-01") })).toBe(0);
    const under = computed({ ...rsu, instrument: "esop", exercisePrice: 150, exerciseDate: "2026-05-01" });
    expect(under.perquisite.value).toBe(0);
  });

  it("rejects negative and inconsistent entries", () => {
    const bad = computeEquity({
      ...rsu,
      salaryIncome: -1,
      shares: 10,
      sale: { shares: 11, price: -2, date: "2024-01-01", otherListedLtcg: 0 },
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(["salary", "saleDate", "salePrice", "soldShares"]);
  });
});

/* ------------------------------------------------------------------ Form parsing */

describe("form parsing", () => {
  it("reports negative, oversized and non-numeric entries", () => {
    const { num, errors } = formReader({ a: "-5", b: "99999999999", c: "abc", d: "1,00,000" });
    num("a", { label: "A" });
    num("b", { label: "B" });
    num("c", { label: "C" });
    expect(num("d", { label: "D" })).toBe(100_000);
    expect(Object.keys(errors).sort()).toEqual(["a", "b", "c"]);
  });

  it("accepts only real dates", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("")).toBe(false);
  });
});
