/**
 * Real salary hike: what a headline CTC change means for monthly bank credit,
 * annual cash, first-year money and inflation-adjusted pay.
 */

import { computeSalaryLiability } from "@/lib/financial/tax/liability";
import {
  employeePf,
  evaluatePackage,
  oldRegimeDeductions,
  requiredCtcForMonthlyTakeHome,
  smallestAmountMeeting,
  splitCtc,
  DEFAULT_BASIC_SHARE_OF_CTC,
  type PackageResult,
  type PfMode,
  type SalaryPackage,
} from "@/lib/financial/salary/package";
import { percentChange } from "@/lib/financial/money";
import { DEFAULT_PROFESSIONAL_TAX_ANNUAL_ESTIMATE } from "@/lib/config/professional-tax";
import type { TaxRegime } from "@/types/salary";

export type AmountBasis = "ctc" | "gross";

export type HikeSide = {
  /** Annual CTC or annual gross (including target variable), per `basis`. */
  annualAmount: number;
  /** Annual target variable pay at 100% payout, included in annualAmount. */
  variableTarget: number;
  /** Fixed cash salary excluding employer PF/gratuity, when known. */
  fixedGross?: number;
  /** Annual Basic + DA, when known. */
  basic?: number;
  monthlyTakeHomeOverride?: number;
  /** Monthly job-related expenses (commute, meals, etc.). */
  monthlyWorkExpenses?: number;
};

export type HikeAssumptions = {
  basis: AmountBasis;
  regime: TaxRegime;
  pfMode: PfMode;
  professionalTax?: number;
  otherOldRegimeDeductions?: number;
  expectedPayoutPercent: number;
  /** Annual inflation in percent, user-supplied. */
  inflationPercent: number;
};

export type HikeExtras = {
  /** Monthly differences after the change; negative means you spend less. */
  rentChange?: number;
  travelChange?: number;
  otherExpenseChange?: number;
  joiningBonus?: number;
  retentionBonus?: number;
  relocationCost?: number;
  noticeBuyout?: number;
};

export function buildPackage(side: HikeSide, a: HikeAssumptions): SalaryPackage {
  const variableTarget = Math.max(0, side.variableTarget);
  let fixedGross: number;
  let basic: number;

  if (a.basis === "ctc") {
    const split = splitCtc({
      annualCtc: side.annualAmount,
      variableTarget,
      basic: side.basic,
      pfMode: a.pfMode,
    });
    fixedGross = side.fixedGross ?? split.fixedGross;
    basic = side.basic ?? Math.min(split.basic, fixedGross);
  } else {
    fixedGross = side.fixedGross ?? Math.max(0, side.annualAmount - variableTarget);
    basic = side.basic ?? fixedGross * DEFAULT_BASIC_SHARE_OF_CTC;
  }

  return {
    fixedGross,
    variableTarget,
    basic,
    pfMode: a.pfMode,
    regime: a.regime,
    professionalTax: a.professionalTax,
    otherOldRegimeDeductions: a.otherOldRegimeDeductions,
    monthlyTakeHomeOverride: side.monthlyTakeHomeOverride,
  };
}

/** Real growth = (1 + nominal) / (1 + inflation) − 1, all in percent. */
export function realGrowthPercent(nominalPercent: number | null, inflationPercent: number): number | null {
  if (nominalPercent === null || inflationPercent <= -100) return null;
  return ((1 + nominalPercent / 100) / (1 + inflationPercent / 100) - 1) * 100;
}

export type BreakEven =
  | { kind: "not-needed" }
  | { kind: "never" }
  | { kind: "months"; months: number };

export function breakEven(netOneTimeCost: number, monthlyBenefit: number): BreakEven {
  if (netOneTimeCost <= 0) return { kind: "not-needed" };
  if (monthlyBenefit <= 0) return { kind: "never" };
  return { kind: "months", months: Math.ceil(netOneTimeCost / monthlyBenefit) };
}

/** Extra tax caused by adding a one-off taxable amount on top of annual salary. */
function taxOnOneOff(pkg: SalaryPackage, payoutPercent: number, amount: number): number {
  if (amount <= 0) return 0;
  const salary = pkg.fixedGross + (pkg.variableTarget * payoutPercent) / 100;
  const pf = employeePf(pkg.basic, pkg.pfMode);
  const tax = (income: number) =>
    computeSalaryLiability({
      regime: pkg.regime,
      salaryIncome: income,
      section80CAmounts: pf.taxYear,
      otherOldRegimeDeductions: oldRegimeDeductions(pkg),
    }).total;
  return Math.max(0, tax(salary + amount) - tax(salary));
}

export type ScenarioRow = {
  payoutPercent: number;
  current: PackageResult;
  revised: PackageResult;
  annualCashChange: number;
  recurringAnnualBenefit: number;
  firstYearBenefit: number;
};

export type HikeAnalysis = {
  ctcChange: number;
  ctcChangePercent: number | null;
  fixedChange: number;
  fixedChangePercent: number | null;
  current: PackageResult;
  revised: PackageResult;
  monthlyTakeHomeChange: number;
  annualTakeHomeChange: number;
  inHandHikePercent: number | null;
  incrementalAnnualTax: number;
  incrementalAnnualPf: number;
  realInHandGrowthPercent: number | null;
  realCtcGrowthPercent: number | null;
  monthlyExpenseChange: number;
  monthlySurplusChange: number;
  recurringAnnualBenefit: number;
  oneTime: {
    bonusesAfterTax: number;
    bonusTax: number;
    costs: number;
    net: number;
  };
  firstYearBenefit: number;
  breakEven: BreakEven;
  /** CTC needed to keep the current monthly surplus; null if unsolvable. */
  requiredCtcToBreakEven: number | null;
  scenarios: ScenarioRow[];
  insights: string[];
};

function monthlyExpenseChange(current: HikeSide, revised: HikeSide, extras: HikeExtras): number {
  return (
    (extras.rentChange ?? 0) +
    (extras.travelChange ?? 0) +
    (extras.otherExpenseChange ?? 0) +
    ((revised.monthlyWorkExpenses ?? 0) - (current.monthlyWorkExpenses ?? 0))
  );
}

function analyseAt(
  currentPkg: SalaryPackage,
  revisedPkg: SalaryPackage,
  payoutPercent: number,
  expenseChange: number,
  extras: HikeExtras
): ScenarioRow & { bonusTax: number; oneTimeNet: number; bonusesAfterTax: number; costs: number } {
  const current = evaluatePackage(currentPkg, payoutPercent);
  const revised = evaluatePackage(revisedPkg, payoutPercent);
  const annualCashChange = revised.annualCash - current.annualCash;
  const recurringAnnualBenefit = annualCashChange - expenseChange * 12;

  const bonuses = Math.max(0, extras.joiningBonus ?? 0) + Math.max(0, extras.retentionBonus ?? 0);
  const bonusTax = taxOnOneOff(revisedPkg, payoutPercent, bonuses);
  const costs = Math.max(0, extras.relocationCost ?? 0) + Math.max(0, extras.noticeBuyout ?? 0);
  const bonusesAfterTax = bonuses - bonusTax;
  const oneTimeNet = bonusesAfterTax - costs;

  return {
    payoutPercent,
    current,
    revised,
    annualCashChange,
    recurringAnnualBenefit,
    firstYearBenefit: recurringAnnualBenefit + oneTimeNet,
    bonusTax,
    bonusesAfterTax,
    costs,
    oneTimeNet,
  };
}

export function analyseHike(input: {
  current: HikeSide;
  revised: HikeSide;
  assumptions: HikeAssumptions;
  extras?: HikeExtras;
}): HikeAnalysis {
  const { current, revised, assumptions } = input;
  const extras = input.extras ?? {};
  const currentPkg = buildPackage(current, assumptions);
  const revisedPkg = buildPackage(revised, assumptions);
  const expenseChange = monthlyExpenseChange(current, revised, extras);
  const expected = Math.max(0, assumptions.expectedPayoutPercent);

  const main = analyseAt(currentPkg, revisedPkg, expected, expenseChange, extras);
  const scenarios = Array.from(new Set([0, expected, 100]))
    .sort((a, b) => a - b)
    .map((p) => analyseAt(currentPkg, revisedPkg, p, expenseChange, extras));

  const monthlyTakeHomeChange = main.revised.monthlyTakeHome - main.current.monthlyTakeHome;
  const inHandHikePercent = percentChange(main.current.monthlyTakeHome, main.revised.monthlyTakeHome);
  const ctcChangePercent = percentChange(current.annualAmount, revised.annualAmount);
  const monthlySurplusChange = monthlyTakeHomeChange - expenseChange;

  // Compare modelled with modelled so a payslip override offsets consistently.
  const modelledCurrent = evaluatePackage({ ...currentPkg, monthlyTakeHomeOverride: undefined }, 0);
  const requiredCtcToBreakEven = requiredCtcFor(
    modelledCurrent.monthlyTakeHome + expenseChange,
    revised,
    assumptions
  );

  const realInHandGrowthPercent = realGrowthPercent(inHandHikePercent, assumptions.inflationPercent);

  const result: HikeAnalysis = {
    ctcChange: revised.annualAmount - current.annualAmount,
    ctcChangePercent,
    fixedChange: revisedPkg.fixedGross - currentPkg.fixedGross,
    fixedChangePercent: percentChange(currentPkg.fixedGross, revisedPkg.fixedGross),
    current: main.current,
    revised: main.revised,
    monthlyTakeHomeChange,
    annualTakeHomeChange: main.annualCashChange,
    inHandHikePercent,
    incrementalAnnualTax: main.revised.annualTax - main.current.annualTax,
    incrementalAnnualPf: main.revised.annualEmployeePf - main.current.annualEmployeePf,
    realInHandGrowthPercent,
    realCtcGrowthPercent: realGrowthPercent(ctcChangePercent, assumptions.inflationPercent),
    monthlyExpenseChange: expenseChange,
    monthlySurplusChange,
    recurringAnnualBenefit: main.recurringAnnualBenefit,
    oneTime: {
      bonusesAfterTax: main.bonusesAfterTax,
      bonusTax: main.bonusTax,
      costs: main.costs,
      net: main.oneTimeNet,
    },
    firstYearBenefit: main.firstYearBenefit,
    breakEven: breakEven(-main.oneTimeNet, main.recurringAnnualBenefit / 12),
    requiredCtcToBreakEven,
    scenarios,
    insights: [],
  };
  result.insights = buildInsights(result, assumptions, current, revised);
  return result;
}

/** CTC (or gross) needed for a modelled monthly take-home, holding the revised mix constant. */
function requiredCtcFor(targetMonthly: number, mix: HikeSide, a: HikeAssumptions): number | null {
  const share = mix.annualAmount > 0 ? Math.min(0.9, mix.variableTarget / mix.annualAmount) : 0;
  if (a.basis === "ctc") {
    return requiredCtcForMonthlyTakeHome({
      targetMonthlyTakeHome: targetMonthly,
      regime: a.regime,
      pfMode: a.pfMode,
      variableShareOfCtc: share,
      professionalTax: a.professionalTax ?? DEFAULT_PROFESSIONAL_TAX_ANNUAL_ESTIMATE,
    });
  }
  const target = Math.max(0, targetMonthly);
  if (target === 0) return 0;
  const takeHome = (gross: number) =>
    evaluatePackage(
      buildPackage({ annualAmount: gross, variableTarget: gross * share }, a),
      0
    ).monthlyTakeHome;
  return smallestAmountMeeting(takeHome, target);
}

export type RequiredHike = {
  requiredAmount: number | null;
  requiredHikePercent: number | null;
  targetMonthlyTakeHome: number;
};

/** Amount to ask for so that monthly savings rise by `extraMonthlySavings` after added expenses. */
export function requiredHike(input: {
  current: HikeSide;
  assumptions: HikeAssumptions;
  extraMonthlySavings: number;
  extraMonthlyExpenses?: number;
}): RequiredHike {
  const currentPkg = buildPackage(
    { ...input.current, monthlyTakeHomeOverride: undefined },
    input.assumptions
  );
  const modelled = evaluatePackage(currentPkg, 0).monthlyTakeHome;
  const target =
    modelled + Math.max(0, input.extraMonthlySavings) + (input.extraMonthlyExpenses ?? 0);
  const requiredAmount = requiredCtcFor(target, input.current, input.assumptions);
  return {
    requiredAmount,
    requiredHikePercent:
      requiredAmount === null ? null : percentChange(input.current.annualAmount, requiredAmount),
    targetMonthlyTakeHome: target,
  };
}

/** Quick mode B: revised amount from a percentage. */
export function revisedFromPercent(current: number, percent: number): number {
  return Math.max(0, current * (1 + percent / 100));
}

/**
 * Cash effect inside the current tax year when the new salary starts part-way:
 * tax is computed on the blended salary actually paid from April to March.
 * `effectiveMonth` is the calendar month (1–12) of the first revised salary.
 */
export function currentTaxYearImpact(
  current: HikeSide,
  revised: HikeSide,
  assumptions: HikeAssumptions,
  effectiveMonth: number
): { monthsOnRevised: number; extraFixedTakeHome: number } {
  const monthIndex = (((effectiveMonth - 4) % 12) + 12) % 12; // April = 0
  const monthsOnRevised = 12 - monthIndex;
  const a = buildPackage({ ...current, monthlyTakeHomeOverride: undefined }, assumptions);
  const b = buildPackage({ ...revised, monthlyTakeHomeOverride: undefined }, assumptions);
  const blend = (x: number, y: number) => (x * monthIndex + y * monthsOnRevised) / 12;
  const blended: SalaryPackage = {
    ...b,
    fixedGross: blend(a.fixedGross, b.fixedGross),
    basic: blend(a.basic, b.basic),
  };
  const extraFixedTakeHome =
    evaluatePackage(blended, 0).annualFixedTakeHome - evaluatePackage(a, 0).annualFixedTakeHome;
  return { monthsOnRevised, extraFixedTakeHome };
}

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Math.abs(n));
const pct = (n: number) => `${Number(n.toFixed(2))}%`;
const verb = (n: number) => (n >= 0 ? "increased" : "decreased");

function buildInsights(
  r: HikeAnalysis,
  a: HikeAssumptions,
  current: HikeSide,
  revised: HikeSide
): string[] {
  const out: string[] = [];
  const label = a.basis === "ctc" ? "CTC" : "gross salary";
  if (r.ctcChangePercent !== null && r.inHandHikePercent !== null) {
    out.push(
      `Your ${label} ${verb(r.ctcChangePercent)} by ${pct(Math.abs(r.ctcChangePercent))}, but your estimated monthly take-home ${verb(r.inHandHikePercent)} by ${pct(Math.abs(r.inHandHikePercent))}.`
    );
  }
  if (r.monthlyExpenseChange !== 0) {
    out.push(
      r.monthlySurplusChange < 0
        ? `After the change in expenses, you may have ${inr(r.monthlySurplusChange)} less each month.`
        : `After the change in expenses, you may have ${inr(r.monthlySurplusChange)} more each month.`
    );
  }
  if (r.realInHandGrowthPercent !== null && a.inflationPercent > 0) {
    out.push(
      `At your ${pct(a.inflationPercent)} inflation assumption, take-home ${r.realInHandGrowthPercent >= 0 ? "grows" : "shrinks"} by about ${pct(Math.abs(r.realInHandGrowthPercent))} in real terms.`
    );
  }
  const currentShare = current.annualAmount > 0 ? current.variableTarget / current.annualAmount : 0;
  const revisedShare = revised.annualAmount > 0 ? revised.variableTarget / revised.annualAmount : 0;
  if (revisedShare > currentShare + 0.001) {
    const zero = r.scenarios[0];
    out.push(
      `More of the new package is variable. If variable pays nothing, annual cash ${zero.annualCashChange >= 0 ? "rises" : "falls"} by ${inr(zero.annualCashChange)}.`
    );
  }
  if (r.incrementalAnnualTax > 0 && r.ctcChange > 0) {
    out.push(`About ${inr(r.incrementalAnnualTax)} of the annual increase goes to extra income tax at your payout assumption.`);
  }
  if (r.breakEven.kind === "months") {
    out.push(`One-time costs would take about ${r.breakEven.months} month(s) of the recurring benefit to recover.`);
  } else if (r.breakEven.kind === "never") {
    out.push("One-time costs are not recovered because the recurring benefit is zero or negative.");
  }
  return out;
}
