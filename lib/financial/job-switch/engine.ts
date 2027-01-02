/**
 * Job-switch tax for Tax Year 2026–27: one liability on the salary from every
 * employer, compared with the tax already and still to be deducted.
 *
 * Rules (docs/salaryexit-v2/04-financial-source-register.md):
 * - Slabs, standard deduction, rebate, surcharge, cess come from
 *   lib/financial/tax/liability.ts (TAX-SLAB-*-2627, TAX-STD-DED-2627,
 *   TAX-REBATE-*-2627, TAX-SURCHARGE-*-2627, TAX-CESS-2627).
 * - TDS-392-2627: s.392(4)(a) the current employer takes into account what the
 *   employee declares; s.392(5) shortfall is adjusted in later deductions.
 * - FORM-122-2627: the declaration of other-employer salary and TDS.
 *
 * Figures are kept unrounded; rounding happens only at display.
 */

import { DEFAULT_TAX_SETTINGS } from "@/lib/config/tax-defaults";
import { computeSalaryLiability } from "@/lib/financial/tax/liability";
import type { TaxRegime } from "@/types/salary";
import {
  isInTaxYear,
  isRealDate,
  monthIndexOf,
  TAX_YEAR_END,
  TAX_YEAR_MONTHS,
} from "@/lib/financial/job-switch/tax-year";

export type Residency = "under60" | "senior" | "superSenior" | "nonResident";

/** How the previous employer's salary figure was stated. */
export type SalaryFigureBasis = "gross" | "afterNewStandardDeduction" | "afterOldStandardDeduction";

export const UNSUPPORTED_INCOME = [
  { id: "capitalGains", label: "Capital gains (shares, mutual funds, property)" },
  { id: "crypto", label: "Crypto or other virtual digital assets" },
  { id: "lottery", label: "Lottery, game or betting winnings" },
  { id: "business", label: "Business, freelance or professional income" },
  { id: "rental", label: "Rent from a let-out property, or its loss" },
  { id: "foreign", label: "Foreign income or foreign tax credit" },
] as const;

export type UnsupportedIncomeId = (typeof UNSUPPORTED_INCOME)[number]["id"];

export type PreviousEmployer = {
  start: string;
  end: string;
  /** Salary paid or due, excluding the settlement amount below. */
  salaryPaid: number;
  salaryBasis: SalaryFigureBasis;
  /** HRA, LTC and similar exemptions inside salaryPaid. Old regime only. */
  exemptions: number;
  /** Taxable full-and-final amounts not already inside salaryPaid. */
  settlement: number;
  tds: number;
  /** Declared to the current employer (Form 122). */
  declared: boolean;
};

export type CurrentEmployer = {
  start: string;
  /** Tax-year month index of the last salary received (April = 0), or null if none yet. */
  lastPaidMonth: number | null;
  salaryPaid: number;
  /** Exemptions expected for the whole period with this employer. Old regime only. */
  exemptions: number;
  joiningBonus: number;
  tdsSoFar: number;
  monthlySalary: number;
  otherExpectedPay: number;
  /** TDS payroll deducts in each remaining month, or null to model it. */
  monthlyTds: number | null;
};

export type OldRegimeDeductions = {
  /** Section 123 (earlier 80C), capped at ₹1,50,000 (TAX-DED-123-2627). */
  section123: number;
  /** TAX-PT-DED-2627. */
  professionalTax: number;
  /** Self-occupied home-loan interest, capped at ₹2,00,000 (TAX-HP-INTEREST-2627). */
  homeLoanInterest: number;
  /** Own NPS, s.124(3), capped at ₹50,000 (TAX-DED-124-2627). */
  ownNps: number;
  /** Anything else the user is eligible for, already limited by the user. */
  other: number;
};

export type JobSwitchInput = {
  regime: TaxRegime;
  residency: Residency;
  previous: PreviousEmployer[];
  current: CurrentEmployer;
  /** Income taxed at slab rates, e.g. interest. */
  otherIncome: number;
  /** TDS/TCS already deducted or collected on non-salary income. */
  otherTds: number;
  otherDeclared: boolean;
  deductions: OldRegimeDeductions;
  unsupportedIncome: UnsupportedIncomeId[];
};

export const HOME_LOAN_INTEREST_CAP = 200_000; // TAX-HP-INTEREST-2627
export const OWN_NPS_CAP = 50_000; // TAX-DED-124-2627

/** `field` matches the form control id so errors can sit beside the input. */
export type Issue = { field: string; message: string };

export type EmployerView = {
  /** Tax this employer would compute on what it knows. */
  employerTax: number;
  remainingTds: number;
  monthlyTds: number | null;
  totalTds: number;
  /** Positive: still to pay with the return. Negative: excess, claimable as refund. */
  balance: number;
};

export type SeparateRow = {
  label: string;
  salary: number;
  standardDeduction: number;
  taxableIncome: number;
  rebate: number;
  tax: number;
};

export type RegimeOutcome = {
  regime: TaxRegime;
  salaryIncome: number;
  standardDeduction: number;
  deductions: number;
  taxableIncome: number;
  surcharge: number;
  liability: number;
  tdsSoFar: number;
  futureTds: number;
  futureTdsIsModelled: boolean;
  balance: number;
  requiredMonthlyTds: number | null;
  additionalPerMonth: number | null;
  scenarios: { asEntered: EmployerView; noneDeclared: EmployerView; allDeclared: EmployerView };
  separate: {
    rows: SeparateRow[];
    taxTotal: number;
    standardDeductionTotal: number;
    combinedSalaryOnlyTax: number;
    /** Combined salary-only tax minus the sum of separate calculations. */
    gap: number;
  };
};

export type JobSwitchResult = {
  grossSalary: number;
  previousSalary: number;
  currentSalary: number;
  combinedIncome: number;
  previousTds: number;
  currentTdsSoFar: number;
  otherTds: number;
  remainingMonths: number;
  futureSalary: number;
  selected: RegimeOutcome;
  /** Null when that regime is not modelled for this person. */
  regimes: Record<TaxRegime, RegimeOutcome | null>;
  warnings: string[];
};

export type JobSwitchOutcome = { ok: true; result: JobSwitchResult } | { ok: false; issues: Issue[] };

export function remainingPayrollMonths(current: Pick<CurrentEmployer, "start" | "lastPaidMonth">): number {
  const joinIndex = monthIndexOf(current.start);
  const lastDone = current.lastPaidMonth ?? joinIndex - 1;
  return Math.max(0, TAX_YEAR_MONTHS.length - 1 - lastDone);
}

function addBackFor(basis: SalaryFigureBasis): number {
  const fy = DEFAULT_TAX_SETTINGS.financialYear;
  if (basis === "afterNewStandardDeduction") return fy.standardDeductionNewRegime;
  if (basis === "afterOldStandardDeduction") return fy.standardDeductionOldRegime;
  return 0;
}

/** Gross salary before any standard deduction, so the deduction is applied only once. */
export function previousGross(p: PreviousEmployer): number {
  return p.salaryPaid > 0 ? p.salaryPaid + addBackFor(p.salaryBasis) : 0;
}

function checkDate(issues: Issue[], field: string, value: string, label: string): boolean {
  if (!value) {
    issues.push({ field, message: `Enter the ${label}.` });
    return false;
  }
  if (!isRealDate(value)) {
    issues.push({ field, message: `The ${label} is not a valid date.` });
    return false;
  }
  if (!isInTaxYear(value)) {
    issues.push({
      field,
      message: `The ${label} is outside 1 April 2026 to 31 March 2027. Do not mix Tax Years: enter only this year’s employment and pay.`,
    });
    return false;
  }
  return true;
}

export function validateJobSwitch(input: JobSwitchInput): Issue[] {
  const issues: Issue[] = [];
  const { current } = input;

  if (input.residency === "nonResident") {
    issues.push({ field: "residency", message: "Non-resident tax is not modelled by this tool." });
  }
  if (input.previous.length === 0) {
    issues.push({ field: "prev-0-start", message: "Add at least one previous employer." });
  }

  const nonNegative: [string, number][] = [
    ["otherIncome", input.otherIncome],
    ["otherTds", input.otherTds],
    ["section123", input.deductions.section123],
    ["professionalTax", input.deductions.professionalTax],
    ["homeLoanInterest", input.deductions.homeLoanInterest],
    ["ownNps", input.deductions.ownNps],
    ["otherDeductions", input.deductions.other],
    ["cur-salary", current.salaryPaid],
    ["cur-exemptions", current.exemptions],
    ["cur-bonus", current.joiningBonus],
    ["cur-tds", current.tdsSoFar],
    ["cur-monthly", current.monthlySalary],
    ["cur-other-pay", current.otherExpectedPay],
    ["cur-monthly-tds", current.monthlyTds ?? 0],
  ];
  input.previous.forEach((p, i) => {
    nonNegative.push(
      [`prev-${i}-salary`, p.salaryPaid],
      [`prev-${i}-exemptions`, p.exemptions],
      [`prev-${i}-settlement`, p.settlement],
      [`prev-${i}-tds`, p.tds],
    );
  });
  for (const [field, value] of nonNegative) {
    if (!Number.isFinite(value) || value < 0) issues.push({ field, message: "Amounts cannot be negative." });
  }

  // Periods.
  const periods: { name: string; field: string; start: string; end: string }[] = [];
  input.previous.forEach((p, i) => {
    const startOk = checkDate(issues, `prev-${i}-start`, p.start, "joining date");
    const endOk = checkDate(issues, `prev-${i}-end`, p.end, "last working day");
    if (startOk && endOk) {
      if (p.end < p.start) {
        issues.push({ field: `prev-${i}-end`, message: "The last working day is before the joining date." });
      } else {
        periods.push({ name: `previous employer ${i + 1}`, field: `prev-${i}-start`, start: p.start, end: p.end });
      }
    }
  });
  const currentStartOk = checkDate(issues, "cur-start", current.start, "joining date with the current employer");
  if (currentStartOk) {
    periods.push({ name: "the current employer", field: "cur-start", start: current.start, end: TAX_YEAR_END });
  }
  periods.sort((a, b) => a.start.localeCompare(b.start));
  let latest: (typeof periods)[number] | null = null;
  for (const period of periods) {
    if (latest && period.start <= latest.end) {
      issues.push({
        field: period.field,
        message: `Employment periods overlap (${latest.name} and ${period.name}). Two jobs at the same time are not supported; check the dates.`,
      });
    }
    if (!latest || period.end > latest.end) latest = period;
  }

  if (currentStartOk) {
    const joinIndex = monthIndexOf(current.start);
    const last = current.lastPaidMonth;
    if (last !== null && (!Number.isInteger(last) || last < 0 || last > 11 || last < joinIndex)) {
      issues.push({ field: "cur-last-paid", message: "The last salary month is before you joined." });
    }
    if (last === null && current.salaryPaid > 0) {
      issues.push({ field: "cur-last-paid", message: "You entered salary already paid. Choose the last salary month received." });
    }
  }

  // Pay and TDS consistency.
  input.previous.forEach((p, i) => {
    if (p.exemptions > previousGross(p)) {
      issues.push({ field: `prev-${i}-exemptions`, message: "Exemptions cannot be more than the salary." });
    }
    if (p.tds > previousGross(p) + p.settlement) {
      issues.push({ field: `prev-${i}-tds`, message: "TDS cannot be more than the salary and settlement from this employer." });
    }
  });
  const currentTotal =
    current.salaryPaid +
    current.joiningBonus +
    current.otherExpectedPay +
    (currentStartOk ? current.monthlySalary * remainingPayrollMonths(current) : 0);
  if (current.exemptions > currentTotal) {
    issues.push({ field: "cur-exemptions", message: "Exemptions cannot be more than the salary." });
  }
  if (current.tdsSoFar > current.salaryPaid + current.joiningBonus) {
    issues.push({
      field: "cur-tds",
      message: "TDS so far is more than the pay received from this employer. Do not include a previous employer’s TDS here.",
    });
  }
  if (current.monthlyTds !== null && current.monthlyTds > current.monthlySalary) {
    issues.push({ field: "cur-monthly-tds", message: "Monthly TDS cannot be more than the monthly salary." });
  }

  // Duplicate TDS entries.
  input.previous.forEach((p, i) => {
    if (p.tds <= 0) return;
    const same = (salary: number, tds: number) => salary === p.salaryPaid && tds === p.tds;
    if (input.previous.slice(0, i).some((q) => same(q.salaryPaid, q.tds))) {
      issues.push({
        field: `prev-${i}-tds`,
        message: "Same salary and TDS as another previous employer. This looks like a duplicate entry.",
      });
    }
    if (same(current.salaryPaid, current.tdsSoFar)) {
      issues.push({
        field: "cur-tds",
        message: `Same salary and TDS as previous employer ${i + 1}. Enter only what the current employer itself paid and deducted.`,
      });
    }
  });

  return issues;
}

type Deductions = { section80CAmounts: number; otherOldRegimeDeductions: number };

function deductionArgs(d: OldRegimeDeductions): Deductions {
  return {
    section80CAmounts: d.section123,
    otherOldRegimeDeductions:
      d.professionalTax + Math.min(d.homeLoanInterest, HOME_LOAN_INTEREST_CAP) + Math.min(d.ownNps, OWN_NPS_CAP) + d.other,
  };
}

function computeRegime(regime: TaxRegime, input: JobSwitchInput, remaining: number, currentGross: number): RegimeOutcome {
  const { previous, current } = input;
  const exempt = (amount: number) => (regime === "old" ? amount : 0);
  const prevTaxable = previous.map((p) => previousGross(p) + p.settlement - exempt(p.exemptions));
  const currentTaxable = currentGross - exempt(current.exemptions);
  const salaryIncome = prevTaxable.reduce((a, b) => a + b, currentTaxable);
  const claims = deductionArgs(input.deductions);

  const ageBand =
    input.residency === "senior" ? "senior" : input.residency === "superSenior" ? "superSenior" : "under60";
  const tax = (salary: number, otherIncome = 0) =>
    computeSalaryLiability({ regime, salaryIncome: salary, otherIncome, ageBand, ...claims });

  const combined = tax(salaryIncome, input.otherIncome);
  const previousTds = previous.reduce((a, p) => a + p.tds, 0);
  const tdsSoFar = previousTds + current.tdsSoFar + input.otherTds;

  const view = (declared: boolean[], includeOther: boolean): EmployerView => {
    const salary = prevTaxable.reduce((sum, amount, i) => (declared[i] ? sum + amount : sum), currentTaxable);
    const employerTax = tax(salary, includeOther ? input.otherIncome : 0).total;
    const credit =
      previous.reduce((sum, p, i) => (declared[i] ? sum + p.tds : sum), current.tdsSoFar) +
      (includeOther ? input.otherTds : 0);
    const remainingTds = remaining > 0 ? Math.max(0, employerTax - credit) : 0;
    const totalTds = tdsSoFar + remainingTds;
    return {
      employerTax,
      remainingTds,
      monthlyTds: remaining > 0 ? remainingTds / remaining : null,
      totalTds,
      balance: combined.total - totalTds,
    };
  };

  const scenarios = {
    asEntered: view(previous.map((p) => p.declared), input.otherDeclared),
    noneDeclared: view(previous.map(() => false), false),
    allDeclared: view(previous.map(() => true), true),
  };

  const futureTdsIsModelled = current.monthlyTds === null;
  const futureTds = current.monthlyTds === null ? scenarios.asEntered.remainingTds : current.monthlyTds * remaining;
  const balance = combined.total - tdsSoFar - futureTds;

  // Each employer on its own: its own standard deduction, slabs and rebate.
  // Other claims are applied once, by the current employer.
  const separateRow = (label: string, salary: number, withClaims: boolean): SeparateRow => {
    const l = computeSalaryLiability({ regime, salaryIncome: salary, ...(withClaims ? claims : {}) });
    return {
      label,
      salary,
      standardDeduction: l.standardDeduction,
      taxableIncome: l.taxableIncome,
      rebate: l.rebate,
      tax: l.total,
    };
  };
  const rows = [
    ...prevTaxable.map((salary, i) => separateRow(`Previous employer ${i + 1}`, salary, false)),
    separateRow("Current employer", currentTaxable, true),
  ];
  const taxTotal = rows.reduce((a, r) => a + r.tax, 0);
  const combinedSalaryOnlyTax = tax(salaryIncome).total;

  return {
    regime,
    salaryIncome,
    standardDeduction: combined.standardDeduction,
    deductions: combined.deductions,
    taxableIncome: combined.taxableIncome,
    surcharge: combined.surcharge,
    liability: combined.total,
    tdsSoFar,
    futureTds,
    futureTdsIsModelled,
    balance,
    requiredMonthlyTds: remaining > 0 ? Math.max(0, combined.total - tdsSoFar) / remaining : null,
    additionalPerMonth: remaining > 0 ? Math.max(0, balance) / remaining : null,
    scenarios,
    separate: {
      rows,
      taxTotal,
      standardDeductionTotal: rows.reduce((a, r) => a + r.standardDeduction, 0),
      combinedSalaryOnlyTax,
      gap: combinedSalaryOnlyTax - taxTotal,
    },
  };
}

export function computeJobSwitch(input: JobSwitchInput): JobSwitchOutcome {
  const issues = validateJobSwitch(input);
  if (issues.length > 0) return { ok: false, issues };

  const { previous, current } = input;
  const remaining = remainingPayrollMonths(current);
  const futureSalary = current.monthlySalary * remaining + current.otherExpectedPay;
  const currentGross = current.salaryPaid + current.joiningBonus + futureSalary;
  const previousSalary = previous.reduce((a, p) => a + previousGross(p) + p.settlement, 0);
  const grossSalary = previousSalary + currentGross;

  const regimes: Record<TaxRegime, RegimeOutcome | null> = {
    new: computeRegime("new", input, remaining, currentGross),
    old: input.residency === "nonResident" ? null : computeRegime("old", input, remaining, currentGross),
  };
  const selected = regimes[input.regime] as RegimeOutcome;

  const warnings: string[] = [];
  const unsupported = UNSUPPORTED_INCOME.filter((u) => input.unsupportedIncome.includes(u.id));
  if (unsupported.length > 0) {
    warnings.push(
      `Not included in these figures: ${unsupported.map((u) => u.label.toLowerCase()).join("; ")}. Your total tax for the year will differ.`,
    );
  }
  if (current.lastPaidMonth !== null && current.salaryPaid === 0) {
    warnings.push("You chose a last salary month but entered ₹0 salary paid by the current employer. Check that figure.");
  }
  if (remaining > 0 && current.monthlySalary === 0) {
    warnings.push("No expected monthly salary entered, so the remaining payroll months add no income.");
  }
  if (current.tdsSoFar > 0 && previous.some((p) => p.tds === current.tdsSoFar)) {
    warnings.push(
      "The current employer’s TDS equals a previous employer’s TDS. Check you have not entered the same deduction twice.",
    );
  }
  if (remaining === 0 && selected.balance >= 1) {
    warnings.push("No payroll months are left in the Tax Year, so the balance cannot be collected through salary TDS.");
  }
  if (current.monthlySalary > 0 && (selected.requiredMonthlyTds ?? 0) > current.monthlySalary) {
    warnings.push("The TDS needed each month is more than your expected monthly salary. Plan to pay part of it yourself.");
  }
  if (selected.surcharge > 0) {
    warnings.push("Taxable income is above ₹50 lakh, so surcharge is included.");
  }

  return {
    ok: true,
    result: {
      grossSalary,
      previousSalary,
      currentSalary: currentGross,
      combinedIncome: grossSalary + input.otherIncome,
      previousTds: previous.reduce((a, p) => a + p.tds, 0),
      currentTdsSoFar: current.tdsSoFar,
      otherTds: input.otherTds,
      remainingMonths: remaining,
      futureSalary,
      selected,
      regimes,
      warnings,
    },
  };
}
