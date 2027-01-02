/**
 * Salary Wrapped arithmetic. Pure. Works only with what was entered: a missing
 * value stays null and is never estimated or extrapolated.
 *
 * Field meanings (monthly entry, or annual total of the same thing):
 * - gross / takeHome: regular pay, EXCLUDING bonus
 * - bonusGross / bonusNet: bonus before tax / as credited after tax
 * - tds: all income tax deducted, including tax on the bonus
 */

import { percentChange } from "@/lib/financial/money";
import { MONTH_NAMES } from "./years";

export const PAY_FIELDS = [
  "gross",
  "takeHome",
  "bonusGross",
  "bonusNet",
  "tds",
  "employeePf",
  "employerPf",
  "professionalTax",
] as const;

export type PayField = (typeof PAY_FIELDS)[number];
export type PayEntry = Record<PayField, number | null>;
export type WrappedMode = "monthly" | "annual";

export type WrappedInput = {
  mode: WrappedMode;
  /** Twelve entries, January first. Used in monthly mode. */
  months: PayEntry[];
  /** Used in annual mode. */
  annual: PayEntry;
  /** Average spending per month. */
  monthlyExpenses: number | null;
  /** When entered, replaces the derived savings figure. */
  annualSavings: number | null;
  /** Money that could be used today. */
  liquidSavings: number | null;
  previousGross: number | null;
  previousTakeHome: number | null;
  hoursPerWeek: number | null;
  weeksWorked: number | null;
};

/** `months` is how many months the value covers (annual mode: 12 or 0). */
export type Total = { value: number | null; months: number };

/** A derived figure, or the reason it cannot be shown. */
export type Metric = { value: number | null; reason: string | null };

export type MonthAmount = { month: number; amount: number };

export type PayChange = {
  field: "gross" | "takeHome";
  fromMonth: number;
  toMonth: number;
  from: number;
  to: number;
  percent: number | null;
};

export type WrappedResult = {
  mode: WrappedMode;
  totals: Record<PayField, Total>;
  /** Regular gross plus bonus before tax. */
  totalEarnings: number | null;
  /** Regular take-home plus bonus credited. */
  totalTakeHome: number | null;
  grossMonths: number;
  takeHomeMonths: number;
  averageMonthlyTakeHome: number | null;
  /** TDS + employee PF + professional tax, counting only what was entered. */
  totalDeductions: number | null;
  /** TDS as a percent of total earnings. */
  tdsShare: Metric;
  /** Null in annual mode: the split needs monthly figures. */
  tdsSplit: { janToMar: number | null; aprToDec: number | null } | null;
  grossGrowth: Metric;
  takeHomeGrowth: Metric;
  /** Month-to-month changes in regular pay (monthly mode). */
  changes: PayChange[];
  /** First entered month against last entered month, when pay changed. */
  withinYearGrowth: PayChange | null;
  savings: {
    value: number | null;
    source: "entered" | "derived" | null;
    months: number;
    ratePercent: number | null;
    reason: string | null;
  };
  paidHours: number | null;
  /** Total take-home divided by paid hours. */
  hourly: Metric;
  /** Liquid savings divided by monthly expenses. */
  runwayMonths: Metric;
  highestMonth: MonthAmount | null;
  lowestMonth: MonthAmount | null;
  warnings: string[];
};

export function emptyPayEntry(): PayEntry {
  return {
    gross: null,
    takeHome: null,
    bonusGross: null,
    bonusNet: null,
    tds: null,
    employeePf: null,
    employerPf: null,
    professionalTax: null,
  };
}

/** Sum of the entered values; null when none were entered. */
function sumEntered(values: (number | null)[]): number | null {
  const entered = values.filter((v): v is number => v !== null);
  return entered.length === 0 ? null : entered.reduce((a, b) => a + b, 0);
}

function computeTotals(input: WrappedInput): Record<PayField, Total> {
  const totals = {} as Record<PayField, Total>;
  for (const field of PAY_FIELDS) {
    if (input.mode === "annual") {
      const value = input.annual[field];
      totals[field] = { value, months: value === null ? 0 : 12 };
    } else {
      const values = input.months.map((m) => m[field]);
      totals[field] = { value: sumEntered(values), months: values.filter((v) => v !== null).length };
    }
  }
  return totals;
}

function sameCoverage(input: WrappedInput, a: PayField, b: PayField): boolean {
  if (input.mode === "annual") return (input.annual[a] === null) === (input.annual[b] === null);
  return input.months.every((m) => (m[a] === null) === (m[b] === null));
}

function yearGrowth(previous: number | null, current: number | null, months: number, what: string): Metric {
  if (previous === null) return { value: null, reason: `Previous year ${what} not entered.` };
  if (current === null) return { value: null, reason: `This year’s ${what} not entered.` };
  if (months < 12) {
    return { value: null, reason: `Needs ${what} for all 12 months (enter 0 for a month without pay).` };
  }
  const value = percentChange(previous, current);
  return value === null
    ? { value: null, reason: `Previous year ${what} is 0, so a percentage is not meaningful.` }
    : { value, reason: null };
}

function payChanges(months: PayEntry[]): { changes: PayChange[]; overall: PayChange | null } {
  const field: "gross" | "takeHome" = months.some((m) => m.gross !== null) ? "gross" : "takeHome";
  const entered = months
    .map((m, month) => ({ month, amount: m[field] }))
    .filter((m): m is MonthAmount => m.amount !== null);
  const change = (a: MonthAmount, b: MonthAmount): PayChange => ({
    field,
    fromMonth: a.month,
    toMonth: b.month,
    from: a.amount,
    to: b.amount,
    percent: percentChange(a.amount, b.amount),
  });
  const changes: PayChange[] = [];
  for (let i = 1; i < entered.length; i += 1) {
    if (entered[i].amount !== entered[i - 1].amount) changes.push(change(entered[i - 1], entered[i]));
  }
  const overall = changes.length > 0 ? change(entered[0], entered[entered.length - 1]) : null;
  return { changes, overall };
}

function findWarnings(input: WrappedInput, totals: Record<PayField, Total>): string[] {
  const rows =
    input.mode === "annual"
      ? [{ name: "Annual totals", entry: input.annual }]
      : input.months.map((entry, i) => ({ name: MONTH_NAMES[i] as string, entry }));
  const warnings: string[] = [];
  for (const { name, entry } of rows) {
    const { gross, takeHome, bonusGross, bonusNet } = entry;
    if (gross !== null && takeHome !== null && takeHome > gross) {
      warnings.push(`${name}: take-home is higher than gross. Check the entry.`);
    }
    if (bonusGross !== null && bonusNet !== null && bonusNet > bonusGross) {
      warnings.push(`${name}: bonus credited is higher than bonus before tax. Check the entry.`);
    }
    if (bonusGross !== null && bonusGross > 0 && bonusNet === null) {
      warnings.push(`${name}: bonus credited is not entered, so total take-home excludes this bonus.`);
    }
    if (bonusNet !== null && bonusNet > 0 && bonusGross === null) {
      warnings.push(`${name}: bonus before tax is not entered, so total earnings excludes this bonus.`);
    }
  }
  if (input.mode === "monthly") {
    for (const [field, label] of [["gross", "Gross pay"], ["takeHome", "Take-home"]] as const) {
      const months = totals[field].months;
      if (months > 0 && months < 12) {
        warnings.push(`${label} is entered for ${months} of 12 months. Totals cover only those months.`);
      }
    }
  }
  return warnings;
}

export function computeWrapped(input: WrappedInput): WrappedResult {
  const totals = computeTotals(input);
  const grossMonths = totals.gross.months;
  const takeHomeMonths = totals.takeHome.months;
  const totalEarnings = sumEntered([totals.gross.value, totals.bonusGross.value]);
  const totalTakeHome = sumEntered([totals.takeHome.value, totals.bonusNet.value]);
  const totalDeductions = sumEntered([totals.tds.value, totals.employeePf.value, totals.professionalTax.value]);

  let tdsShare: Metric;
  if (totals.tds.value === null || totals.gross.value === null) {
    tdsShare = { value: null, reason: "Needs both gross pay and TDS." };
  } else if (!sameCoverage(input, "tds", "gross")) {
    tdsShare = { value: null, reason: "Gross pay and TDS are entered for different months." };
  } else if (!totalEarnings) {
    tdsShare = { value: null, reason: "Total earnings are 0." };
  } else {
    tdsShare = { value: (totals.tds.value / totalEarnings) * 100, reason: null };
  }

  const tdsSplit =
    input.mode === "monthly"
      ? {
          janToMar: sumEntered(input.months.slice(0, 3).map((m) => m.tds)),
          aprToDec: sumEntered(input.months.slice(3).map((m) => m.tds)),
        }
      : null;

  const { changes, overall } =
    input.mode === "monthly" ? payChanges(input.months) : { changes: [], overall: null };

  // Savings. Derived figures cover only the months that have take-home entered.
  const savings: WrappedResult["savings"] = {
    value: null,
    source: null,
    months: 0,
    ratePercent: null,
    reason: null,
  };
  if (input.annualSavings !== null) {
    savings.value = input.annualSavings;
    savings.source = "entered";
    savings.months = 12;
    if (takeHomeMonths < 12) savings.reason = "Savings rate needs take-home for all 12 months.";
  } else if (input.monthlyExpenses === null) {
    savings.reason = "Enter monthly expenses or your annual savings.";
  } else if (totalTakeHome === null || takeHomeMonths === 0) {
    savings.reason = "Enter take-home pay, or your annual savings.";
  } else {
    savings.value = totalTakeHome - input.monthlyExpenses * takeHomeMonths;
    savings.source = "derived";
    savings.months = takeHomeMonths;
  }
  if (savings.value !== null && savings.reason === null) {
    if (totalTakeHome !== null && totalTakeHome > 0) {
      savings.ratePercent = (savings.value / totalTakeHome) * 100;
    } else {
      savings.reason = "Savings rate needs take-home pay above 0.";
    }
  }

  const paidHours =
    input.hoursPerWeek !== null && input.weeksWorked !== null ? input.hoursPerWeek * input.weeksWorked : null;
  let hourly: Metric;
  if (paidHours === null) {
    hourly = { value: null, reason: "Paid hours per week and weeks worked not entered." };
  } else if (paidHours <= 0) {
    hourly = { value: null, reason: "Paid hours are 0." };
  } else if (totalTakeHome === null) {
    hourly = { value: null, reason: "Take-home pay not entered." };
  } else if (takeHomeMonths < 12) {
    hourly = { value: null, reason: "Needs take-home for all 12 months (enter 0 for a month without pay)." };
  } else {
    hourly = { value: totalTakeHome / paidHours, reason: null };
  }

  let runwayMonths: Metric;
  if (input.liquidSavings === null || input.monthlyExpenses === null) {
    runwayMonths = { value: null, reason: "Needs liquid savings and monthly expenses." };
  } else if (input.monthlyExpenses <= 0) {
    runwayMonths = { value: null, reason: "Monthly expenses are 0, so runway has no meaningful limit." };
  } else {
    runwayMonths = { value: input.liquidSavings / input.monthlyExpenses, reason: null };
  }

  // Highest and lowest month by what reached the bank (regular + bonus).
  const banked =
    input.mode === "monthly"
      ? input.months.flatMap((m, month) =>
          m.takeHome === null ? [] : [{ month, amount: m.takeHome + (m.bonusNet ?? 0) }],
        )
      : [];
  const highestMonth = banked.reduce<MonthAmount | null>((a, b) => (a === null || b.amount > a.amount ? b : a), null);
  const lowestMonth = banked.reduce<MonthAmount | null>((a, b) => (a === null || b.amount < a.amount ? b : a), null);

  return {
    mode: input.mode,
    totals,
    totalEarnings,
    totalTakeHome,
    grossMonths,
    takeHomeMonths,
    averageMonthlyTakeHome:
      totalTakeHome !== null && takeHomeMonths > 0 ? totalTakeHome / takeHomeMonths : null,
    totalDeductions,
    tdsShare,
    tdsSplit,
    grossGrowth: yearGrowth(input.previousGross, totalEarnings, grossMonths, "gross pay"),
    takeHomeGrowth: yearGrowth(input.previousTakeHome, totalTakeHome, takeHomeMonths, "take-home"),
    changes,
    withinYearGrowth: overall,
    savings,
    paidHours,
    hourly,
    runwayMonths,
    highestMonth,
    lowestMonth,
    warnings: findWarnings(input, totals),
  };
}

export const WRAPPED_STEPS = [
  { id: "intro", title: "Your year in salary" },
  { id: "earnings", title: "Total earnings" },
  { id: "takeHome", title: "Total take-home" },
  { id: "deductions", title: "Tax and deductions" },
  { id: "growth", title: "Salary growth" },
  { id: "savings", title: "Savings" },
  { id: "hourly", title: "Effective hourly earnings" },
  { id: "runway", title: "Financial runway" },
  { id: "numbers", title: "Your year in numbers" },
  { id: "share", title: "Shareable summary" },
] as const;

export type WrappedStep = (typeof WRAPPED_STEPS)[number];

/** The growth card appears only with a previous-year figure or a mid-year pay change. */
export function wrappedSteps(input: WrappedInput, result: WrappedResult): WrappedStep[] {
  const showGrowth = result.changes.length > 0 || input.previousGross !== null || input.previousTakeHome !== null;
  return WRAPPED_STEPS.filter((step) => step.id !== "growth" || showGrowth);
}
