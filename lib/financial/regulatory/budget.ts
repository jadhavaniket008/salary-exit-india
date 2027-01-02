/**
 * Versioned tax rule sets and a user-built Budget 2027 what-if.
 *
 * Only one set is enacted: Tax Year 2026–27. No Budget 2027 proposal exists
 * (BUDGET-2027-DATE), so there is no "proposed" set. A "hypothetical" set is
 * whatever the user types and is never presented as an announcement.
 * Surcharge and the 4% cess are held at current rules in a hypothesis.
 */

import { computeEmployeePfMonthly } from "@/lib/calculators/pf";
import { progressiveTax } from "@/lib/calculators/income-tax";
import { FY2026_27, type FinancialYearConfig } from "@/lib/config/financial-year";
import { DEFAULT_PF_ASSUMPTIONS } from "@/lib/config/pf";
import { computeSalaryLiability, type Liability } from "@/lib/financial/tax/liability";
import { percentChange } from "@/lib/financial/money";
import { DEFAULT_BASIC_SHARE_OF_CTC, type PfMode } from "@/lib/financial/salary/package";
import { clampNonNegative } from "@/lib/validation/sanitize";
import type { TaxRegime } from "@/types/salary";

export type RuleStatus = "enacted" | "proposed" | "hypothetical";

export type TaxRuleSet = {
  id: string;
  /** Date the values were last checked against the source register. */
  version: string;
  name: string;
  status: RuleStatus;
  fy: FinancialYearConfig;
};

/** TAX-SLAB-NEW-2627, TAX-SLAB-OLD-2627, TAX-STD-DED-2627, TAX-REBATE-*-2627 */
export const ENACTED_RULE_SET: TaxRuleSet = {
  id: "ty-2026-27",
  version: "2026-12-31",
  name: "Tax Year 2026–27",
  status: "enacted",
  fy: FY2026_27,
};

export const RULE_SETS: readonly TaxRuleSet[] = [ENACTED_RULE_SET];

export type Hypothesis = {
  /** Upper limit of every band except the last, rising. */
  limits: number[];
  /** Rate of every band as a percentage; one more entry than limits. */
  ratesPercent: number[];
  standardDeduction: number;
  /** Taxable income up to which the rebate removes the tax. */
  rebateLimit: number;
};

export function enactedHypothesis(regime: TaxRegime): Hypothesis {
  const fy = ENACTED_RULE_SET.fy;
  const slabs = regime === "new" ? fy.newRegimeSlabs : fy.oldRegimeSlabs;
  return {
    limits: slabs.slice(0, -1).map((s) => s.upperInclusive),
    ratesPercent: slabs.map((s) => Math.round(s.marginalRate * 10_000) / 100),
    standardDeduction: regime === "new" ? fy.standardDeductionNewRegime : fy.standardDeductionOldRegime,
    rebateLimit: regime === "new" ? fy.rebate87ANewRegimeIncomeLimit : fy.rebate87AOldRegimeIncomeLimit,
  };
}

export type RuleSetResult = { ok: true; ruleSet: TaxRuleSet } | { ok: false; error: string };

export function buildHypotheticalRuleSet(regime: TaxRegime, h: Hypothesis): RuleSetResult {
  if (h.ratesPercent.length !== h.limits.length + 1) {
    return { ok: false, error: "Every band needs a rate." };
  }
  for (let i = 0; i < h.limits.length; i++) {
    const previous = i === 0 ? 0 : h.limits[i - 1];
    if (!Number.isFinite(h.limits[i]) || h.limits[i] <= previous) {
      return { ok: false, error: `Band ${i + 1} must end above ${i === 0 ? "zero" : `band ${i}`}.` };
    }
  }
  if (h.ratesPercent.some((r) => !Number.isFinite(r) || r < 0 || r > 100)) {
    return { ok: false, error: "Rates must be between 0% and 100%." };
  }
  if (!(h.standardDeduction >= 0) || !(h.rebateLimit >= 0)) {
    return { ok: false, error: "Standard deduction and rebate limit cannot be negative." };
  }
  const slabs = h.ratesPercent.map((rate, i) => ({
    upperInclusive: i < h.limits.length ? h.limits[i] : Number.POSITIVE_INFINITY,
    marginalRate: rate / 100,
  }));
  const base = ENACTED_RULE_SET.fy;
  const fy: FinancialYearConfig =
    regime === "new"
      ? {
          ...base,
          newRegimeSlabs: slabs,
          standardDeductionNewRegime: h.standardDeduction,
          rebate87ANewRegimeIncomeLimit: h.rebateLimit,
        }
      : {
          ...base,
          oldRegimeSlabs: slabs,
          standardDeductionOldRegime: h.standardDeduction,
          rebate87AOldRegimeIncomeLimit: h.rebateLimit,
          // Old regime: full rebate up to the limit, no marginal relief (as today).
          rebate87AOldRegimeMax: progressiveTax(h.rebateLimit, slabs),
        };
  return {
    ok: true,
    ruleSet: { id: "user-hypothesis", version: "user", name: "Your hypothesis", status: "hypothetical", fy },
  };
}

export type BudgetProfile = {
  regime: TaxRegime;
  pfMode: Exclude<PfMode, "custom">;
  professionalTaxAnnual: number;
  /** Old regime deductions besides the standard deduction, PF and professional tax. */
  otherOldRegimeDeductions: number;
};

export type BudgetSide = Liability & { monthlyTax: number; monthlyTakeHome: number };

function monthlyPf(basicAnnual: number, mode: BudgetProfile["pfMode"]): number {
  if (mode === "none") return 0;
  // Run rate at the current ceiling: a future year has no September transition.
  return computeEmployeePfMonthly(basicAnnual / 12, {
    ...DEFAULT_PF_ASSUMPTIONS,
    applyStatutoryWageCeiling: mode === "statutory-ceiling",
  });
}

function side(grossAnnual: number, basicAnnual: number, profile: BudgetProfile, ruleSet: TaxRuleSet): BudgetSide {
  const gross = clampNonNegative(grossAnnual);
  const pf = monthlyPf(clampNonNegative(basicAnnual), profile.pfMode);
  const pt = gross > 0 ? clampNonNegative(profile.professionalTaxAnnual) : 0;
  const liability = computeSalaryLiability(
    {
      regime: profile.regime,
      salaryIncome: gross,
      section80CAmounts: pf * 12,
      otherOldRegimeDeductions: pt + clampNonNegative(profile.otherOldRegimeDeductions),
    },
    ruleSet.fy
  );
  return {
    ...liability,
    monthlyTax: liability.total / 12,
    monthlyTakeHome: (gross - pt - liability.total) / 12 - pf,
  };
}

export type BudgetComparison = {
  current: BudgetSide;
  revised: BudgetSide;
  monthlyChange: number;
  annualTaxChange: number;
  takeHomeChangePercent: number | null;
};

export function compareBudget(
  grossAnnual: number,
  basicAnnual: number,
  profile: BudgetProfile,
  hypothetical: TaxRuleSet
): BudgetComparison {
  const current = side(grossAnnual, basicAnnual, profile, ENACTED_RULE_SET);
  const revised = side(grossAnnual, basicAnnual, profile, hypothetical);
  return {
    current,
    revised,
    monthlyChange: revised.monthlyTakeHome - current.monthlyTakeHome,
    annualTaxChange: revised.total - current.total,
    takeHomeChangePercent: percentChange(current.monthlyTakeHome, revised.monthlyTakeHome),
  };
}

/** Round salary levels for the comparison table. Not percentiles or typical pay. */
export const BUDGET_TABLE_SALARIES = [
  800_000, 1_275_000, 1_500_000, 2_000_000, 3_000_000, 5_000_000, 7_500_000,
] as const;

export function budgetBandTable(profile: BudgetProfile, hypothetical: TaxRuleSet) {
  return BUDGET_TABLE_SALARIES.map((gross) => ({
    gross,
    ...compareBudget(gross, gross * DEFAULT_BASIC_SHARE_OF_CTC, profile, hypothetical),
  }));
}

/** Illustrative what-if for “Load example” and the page text. Not a proposal. */
export const BUDGET_EXAMPLE = {
  grossAnnual: 1_500_000,
  hypothesis: {
    ...enactedHypothesis("new"),
    limits: [500_000, 800_000, 1_200_000, 1_600_000, 2_000_000, 2_400_000],
    standardDeduction: 100_000,
  },
};
