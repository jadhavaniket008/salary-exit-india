/**
 * Salary vs city: what keeps your monthly surplus the same somewhere else.
 *
 * Pure. Every cost is whatever the caller passes in; no city data is built in.
 * Salary and tax come from the shared package and liability engines.
 *
 * Conventions:
 * - Monthly surplus = fixed-pay take-home − monthly spend (variable excluded).
 * - Annual surplus = monthly surplus × 12 + expected variable net of tax.
 * - A refundable deposit is cash you need, never an expense.
 */

import { percentChange } from "@/lib/financial/money";
import {
  DEFAULT_BASIC_SHARE_OF_CTC,
  employeePf,
  evaluatePackage,
  GRATUITY_ACCRUAL_RATE,
  requiredCtcForMonthlyTakeHome,
  splitCtc,
  type PackageResult,
  type SalaryPackage,
} from "@/lib/financial/salary/package";
import { computeSalaryLiability } from "@/lib/financial/tax/liability";
import { clampNonNegative } from "@/lib/validation/sanitize";
import type { TaxRegime } from "@/types/salary";

export const EXPENSE_KEYS = [
  "rent",
  "groceries",
  "utilities",
  "transport",
  "maintenance",
  "officeMeals",
  "childcare",
  "education",
  "insurance",
  "domesticHelp",
  "emi",
  "familyCommitments",
  "other",
] as const;

export type ExpenseKey = (typeof EXPENSE_KEYS)[number];
export type Expenses = Partial<Record<ExpenseKey, number>>;

export type PayBasis = "ctc" | "fixedGross";

export type PayInput = {
  basis: PayBasis;
  /** Annual CTC (includes variable) or annual fixed cash gross (variable on top). */
  annualAmount: number;
  variableTarget: number;
  payoutPercent: number;
  regime: TaxRegime;
  /** Annual. Undefined uses the engine's placeholder estimate. */
  professionalTax?: number;
  /** Actual monthly bank credit; replaces the modelled take-home. */
  monthlyTakeHomeOverride?: number;
  /** Used only by the three-year view. */
  annualRaisePercent?: number;
};

export type SideInput = {
  pay: PayInput;
  expenses: Expenses;
  officeDaysPerWeek: number;
  commuteCostPerOfficeDay: number;
};

export type OneTimeCosts = {
  brokerage: number;
  moving: number;
  temporaryAccommodation: number;
  setup: number;
  refundableDeposit: number;
  joiningBonus: number;
  employerReimbursement: number;
};

export const NO_ONE_TIME_COSTS: OneTimeCosts = {
  brokerage: 0,
  moving: 0,
  temporaryAccommodation: 0,
  setup: 0,
  refundableDeposit: 0,
  joiningBonus: 0,
  employerReimbursement: 0,
};

export function commuteMonthly(officeDaysPerWeek: number, costPerOfficeDay: number): number {
  const days = Math.min(7, clampNonNegative(officeDaysPerWeek));
  return (clampNonNegative(costPerOfficeDay) * days * 52) / 12;
}

export function monthlySpend(side: Pick<SideInput, "expenses" | "officeDaysPerWeek" | "commuteCostPerOfficeDay">): number {
  const listed = EXPENSE_KEYS.reduce((sum, key) => sum + clampNonNegative(side.expenses[key] ?? 0), 0);
  return listed + commuteMonthly(side.officeDaysPerWeek, side.commuteCostPerOfficeDay);
}

type BuiltPackage = { pkg: SalaryPackage; ctcEquivalent: number; variableShare: number };

function buildPackage(pay: PayInput): BuiltPackage {
  const amount = clampNonNegative(pay.annualAmount);
  const variableTarget = clampNonNegative(pay.variableTarget);
  let fixedGross: number;
  let basic: number;
  let ctcEquivalent: number;

  if (pay.basis === "ctc") {
    const split = splitCtc({ annualCtc: amount, variableTarget });
    fixedGross = split.fixedGross;
    basic = split.basic;
    ctcEquivalent = amount;
  } else {
    fixedGross = amount;
    basic = amount * DEFAULT_BASIC_SHARE_OF_CTC;
    const employerPf = employeePf(basic, "statutory-ceiling").monthly * 12;
    ctcEquivalent = amount + variableTarget + employerPf + basic * GRATUITY_ACCRUAL_RATE;
  }

  return {
    pkg: {
      fixedGross,
      variableTarget,
      basic,
      pfMode: "statutory-ceiling",
      regime: pay.regime,
      professionalTax: pay.professionalTax,
      monthlyTakeHomeOverride: pay.monthlyTakeHomeOverride,
    },
    ctcEquivalent,
    variableShare: ctcEquivalent > 0 ? Math.min(1, variableTarget / ctcEquivalent) : 0,
  };
}

export type SideResult = {
  package: PackageResult;
  monthlyTakeHome: number;
  monthlyCommute: number;
  monthlySpend: number;
  monthlySurplus: number;
  annualVariableNet: number;
  annualSurplus: number;
  /** CTC as entered, or estimated from a fixed-gross figure. */
  ctcEquivalent: number;
  variableShare: number;
};

export function evaluateSide(side: SideInput, payoutPercent: number = side.pay.payoutPercent): SideResult {
  const built = buildPackage(side.pay);
  const result = evaluatePackage(built.pkg, payoutPercent);
  const spend = monthlySpend(side);
  const monthlySurplus = result.monthlyTakeHome - spend;
  return {
    package: result,
    monthlyTakeHome: result.monthlyTakeHome,
    monthlyCommute: commuteMonthly(side.officeDaysPerWeek, side.commuteCostPerOfficeDay),
    monthlySpend: spend,
    monthlySurplus,
    annualVariableNet: result.variableNet,
    annualSurplus: monthlySurplus * 12 + result.variableNet,
    ctcEquivalent: built.ctcEquivalent,
    variableShare: built.variableShare,
  };
}

/** Extra tax a joining bonus causes on top of fixed pay and expected variable. */
export function joiningBonusTax(pay: PayInput, bonus: number): number {
  const amount = clampNonNegative(bonus);
  if (amount === 0) return 0;
  const { pkg } = buildPackage(pay);
  const base = pkg.fixedGross + pkg.variableTarget * (clampNonNegative(pay.payoutPercent) / 100);
  const section80CAmounts = employeePf(pkg.basic, pkg.pfMode).taxYear;
  const tax = (salaryIncome: number) =>
    computeSalaryLiability({ regime: pkg.regime, salaryIncome, section80CAmounts }).total;
  return Math.max(0, tax(base + amount) - tax(base));
}

export type BreakEven = {
  /** Take-home needed at the destination to keep the current monthly surplus. */
  monthlyTakeHome: number;
  /** Estimated CTC giving that take-home; null when beyond the search range. */
  annualCtc: number | null;
  /** Change from the current CTC to the break-even CTC. */
  hikePercent: number | null;
};

export function breakEvenForSameSurplus(input: {
  currentMonthlySurplus: number;
  destinationMonthlySpend: number;
  currentCtc: number;
  regime: TaxRegime;
  professionalTax?: number;
  /** 0–1 share of the destination CTC paid as variable. */
  variableShare: number;
}): BreakEven {
  const monthlyTakeHome = Math.max(0, input.destinationMonthlySpend + input.currentMonthlySurplus);
  const annualCtc = requiredCtcForMonthlyTakeHome({
    targetMonthlyTakeHome: monthlyTakeHome,
    regime: input.regime,
    professionalTax: input.professionalTax,
    variableShareOfCtc: input.variableShare,
  });
  return {
    monthlyTakeHome,
    annualCtc,
    hikePercent: annualCtc === null ? null : percentChange(input.currentCtc, annualCtc),
  };
}

/** Months of higher surplus needed to repay the move. 0 = nothing to repay, null = never. */
export function recoveryMonths(netCost: number, monthlyBenefit: number): number | null {
  if (netCost <= 0) return 0;
  if (monthlyBenefit <= 0) return null;
  return Math.ceil(netCost / monthlyBenefit - 1e-9);
}

export type Relocation = {
  oneTimeExpense: number;
  reimbursementApplied: number;
  netMovingCost: number;
  refundableDeposit: number;
  initialCashRequired: number;
  joiningBonusGross: number;
  joiningBonusTax: number;
  joiningBonusNet: number;
  /** Destination annual surplus + net joining bonus − net moving cost. */
  firstYearSurplus: number;
  recoveryMonths: number | null;
};

function relocationFor(
  costs: OneTimeCosts,
  destination: PayInput,
  destinationAnnualSurplus: number,
  recurringAnnualBenefit: number
): Relocation {
  const oneTimeExpense =
    clampNonNegative(costs.brokerage) +
    clampNonNegative(costs.moving) +
    clampNonNegative(costs.temporaryAccommodation) +
    clampNonNegative(costs.setup);
  // Reimbursement can only offset costs; anything above them is ignored.
  const reimbursementApplied = Math.min(clampNonNegative(costs.employerReimbursement), oneTimeExpense);
  const netMovingCost = oneTimeExpense - reimbursementApplied;
  const refundableDeposit = clampNonNegative(costs.refundableDeposit);
  const bonus = clampNonNegative(costs.joiningBonus);
  const bonusTax = joiningBonusTax(destination, bonus);
  const bonusNet = bonus - bonusTax;
  return {
    oneTimeExpense,
    reimbursementApplied,
    netMovingCost,
    refundableDeposit,
    initialCashRequired: refundableDeposit + netMovingCost,
    joiningBonusGross: bonus,
    joiningBonusTax: bonusTax,
    joiningBonusNet: bonusNet,
    firstYearSurplus: destinationAnnualSurplus + bonusNet - netMovingCost,
    recoveryMonths: recoveryMonths(netMovingCost - bonusNet, recurringAnnualBenefit / 12),
  };
}

export type YearRow = {
  year: number;
  a: number;
  b: number;
  cumulativeA: number;
  cumulativeB: number;
};

function raised(side: SideInput, year: number): SideInput {
  const factor = Math.pow(1 + (side.pay.annualRaisePercent ?? 0) / 100, year - 1);
  const override = side.pay.monthlyTakeHomeOverride;
  return {
    ...side,
    pay: {
      ...side.pay,
      annualAmount: side.pay.annualAmount * factor,
      variableTarget: side.pay.variableTarget * factor,
      monthlyTakeHomeOverride: override === undefined ? undefined : override * factor,
    },
  };
}

export type SensitivityRow = {
  id: string;
  label: string;
  annualSurplusA: number;
  annualSurplusB: number;
  difference: number;
};

function sensitivityRow(id: string, label: string, a: number, b: number): SensitivityRow {
  return { id, label, annualSurplusA: a, annualSurplusB: b, difference: b - a };
}

export type ComparisonInput = { a: SideInput; b: SideInput; costs: OneTimeCosts };

export type Comparison = {
  a: SideResult;
  b: SideResult;
  salaryDifference: number;
  salaryChangePercent: number | null;
  monthlySurplusDifference: number;
  recurringAnnualBenefit: number;
  breakEven: BreakEven;
  relocation: Relocation;
  years: YearRow[];
  rentSensitivity: SensitivityRow[];
  variableSensitivity: SensitivityRow[];
};

export function compareRelocation({ a: sideA, b: sideB, costs }: ComparisonInput): Comparison {
  const a = evaluateSide(sideA);
  const b = evaluateSide(sideB);
  const recurringAnnualBenefit = b.annualSurplus - a.annualSurplus;
  const relocation = relocationFor(costs, sideB.pay, b.annualSurplus, recurringAnnualBenefit);

  let cumulativeA = 0;
  let cumulativeB = 0;
  const years = [1, 2, 3].map((year) => {
    const yearA = evaluateSide(raised(sideA, year)).annualSurplus;
    let yearB = evaluateSide(raised(sideB, year)).annualSurplus;
    if (year === 1) yearB += relocation.joiningBonusNet - relocation.netMovingCost;
    cumulativeA += yearA;
    cumulativeB += yearB;
    return { year, a: yearA, b: yearB, cumulativeA, cumulativeB };
  });

  const rent = clampNonNegative(sideB.expenses.rent ?? 0);
  const rentSensitivity = [-10, 10, 20].map((change) => {
    const adjusted = { ...sideB, expenses: { ...sideB.expenses, rent: rent * (1 + change / 100) } };
    return sensitivityRow(
      `rent${change}`,
      `Rent in B ${change > 0 ? "+" : "−"}${Math.abs(change)}%`,
      a.annualSurplus,
      evaluateSide(adjusted).annualSurplus
    );
  });

  const variableSensitivity = (
    [
      ["v0", "Variable pays 0%", 0],
      ["vExpected", "Expected payout", null],
      ["v100", "Variable pays 100%", 100],
    ] as const
  ).map(([id, label, payout]) =>
    sensitivityRow(
      id,
      label,
      evaluateSide(sideA, payout ?? sideA.pay.payoutPercent).annualSurplus,
      evaluateSide(sideB, payout ?? sideB.pay.payoutPercent).annualSurplus
    )
  );

  return {
    a,
    b,
    salaryDifference: b.ctcEquivalent - a.ctcEquivalent,
    salaryChangePercent: percentChange(a.ctcEquivalent, b.ctcEquivalent),
    monthlySurplusDifference: b.monthlySurplus - a.monthlySurplus,
    recurringAnnualBenefit,
    breakEven: breakEvenForSameSurplus({
      currentMonthlySurplus: a.monthlySurplus,
      destinationMonthlySpend: b.monthlySpend,
      currentCtc: a.ctcEquivalent,
      regime: sideB.pay.regime,
      professionalTax: sideB.pay.professionalTax,
      variableShare: b.variableShare,
    }),
    relocation,
    years,
    rentSensitivity,
    variableSensitivity,
  };
}

export type ReverseInput = {
  current: SideInput;
  destination: {
    expenses: Expenses;
    officeDaysPerWeek: number;
    commuteCostPerOfficeDay: number;
    regime: TaxRegime;
    professionalTax?: number;
    /** Percent of the destination CTC expected to be variable. */
    variableSharePercent: number;
  };
};

export type ReverseResult = {
  current: SideResult;
  destinationMonthlySpend: number;
  breakEven: BreakEven;
};

/** Required CTC elsewhere when there is no offer yet. */
export function requiredPayElsewhere({ current, destination }: ReverseInput): ReverseResult {
  const evaluated = evaluateSide(current);
  const destinationMonthlySpend = monthlySpend(destination);
  return {
    current: evaluated,
    destinationMonthlySpend,
    breakEven: breakEvenForSameSurplus({
      currentMonthlySurplus: evaluated.monthlySurplus,
      destinationMonthlySpend,
      currentCtc: evaluated.ctcEquivalent,
      regime: destination.regime,
      professionalTax: destination.professionalTax,
      variableShare: clampNonNegative(destination.variableSharePercent) / 100,
    }),
  };
}
