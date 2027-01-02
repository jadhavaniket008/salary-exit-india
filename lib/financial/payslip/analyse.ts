/**
 * Payslip reconciliation: earnings → printed gross → printed net → bank credit,
 * a PF sanity check, recurring versus one-time pay and questions for HR.
 * All figures are one month in rupees. Pure; nothing is stored or sent.
 */

import { computeEmployeePfFy2026Annual, computeEmployeePfMonthly } from "@/lib/calculators/pf";
import { DEFAULT_PF_ASSUMPTIONS, HISTORICAL_PF_ASSUMPTIONS } from "@/lib/config/pf";
import { formatInr } from "@/lib/format-inr";
import { percentChange } from "@/lib/financial/money";
import { employeePf } from "@/lib/financial/salary/package";
import { computeSalaryLiability } from "@/lib/financial/tax/liability";
import { clampNonNegative } from "@/lib/validation/sanitize";
import { PAYSLIP_FIELDS, type PayslipFieldDefinition, type PayslipFieldId, type PayslipValues } from "./types";

/** Payroll rounds each line, so differences this small are not treated as gaps. */
export const RECONCILE_TOLERANCE = 2;
/** Constitution Article 276(2): professional tax per person cannot exceed this in a year. */
export const PROFESSIONAL_TAX_ANNUAL_CAP = 2_500;

export type PayPeriod = "until-aug-2026" | "sep-2026" | "from-oct-2026";

export type AnalyseOptions = {
  period: PayPeriod;
  /** True when the payslip itself lists employer PF among the deductions. */
  employerPfListedAsDeduction: boolean;
};

export type GrossInterpretation =
  | "all"
  | "after-loss-of-pay"
  | "excluding-reimbursements"
  | "excluding-reimbursements-after-loss-of-pay";

export type GrossCheck = {
  status: "match" | "mismatch" | "not-checked";
  earningsTotal: number;
  printedGross: number | null;
  /** Printed gross minus the earnings total. */
  difference: number | null;
  interpretation: GrossInterpretation | null;
};

export type NetCheck = {
  status: "match" | "mismatch" | "not-checked";
  grossUsed: number;
  deductionsTotal: number;
  computedNet: number;
  printedNet: number | null;
  /** Printed net minus computed net. */
  difference: number | null;
  notes: string[];
};

export type BankCheck = {
  status: "match" | "mismatch" | "not-checked";
  bankCredit: number | null;
  reference: number | null;
  referenceLabel: "printed net pay" | "calculated net pay";
  /** Bank credit minus the reference. */
  difference: number | null;
  includesReimbursements: boolean;
};

export type PfCheck = {
  status: "not-checked" | "not-deducted" | "matches-both" | "matches-ceiling" | "matches-full" | "differs";
  /** Basic + DA entered. */
  wage: number;
  ceiling: number;
  expectedOnCeiling: number;
  expectedOnFullWage: number;
  entered: number;
};

export type ComponentLine = PayslipFieldDefinition & { amount: number };

export type PayslipFlag = { id: string; message: string };

export type PayslipAnalysis = {
  components: ComponentLine[];
  gross: GrossCheck;
  net: NetCheck;
  bank: BankCheck;
  pf: PfCheck;
  recurringMonthly: number;
  oneTimeEarnings: number;
  reimbursements: number;
  annualisedRecurringGross: number;
  employerPfDeducted: boolean;
  flags: PayslipFlag[];
  questions: string[];
};

const amountOf = (values: PayslipValues, id: PayslipFieldId) => clampNonNegative(values[id] ?? 0);
const printed = (values: PayslipValues, id: PayslipFieldId): number | null => {
  const value = values[id];
  return value !== undefined && Number.isFinite(value) && value > 0 ? value : null;
};
const close = (a: number, b: number) => Math.abs(a - b) <= RECONCILE_TOLERANCE;
const sumBy = (values: PayslipValues, predicate: (f: PayslipFieldDefinition) => boolean) =>
  PAYSLIP_FIELDS.filter(predicate).reduce((total, f) => total + amountOf(values, f.id), 0);

export function hasPayslipAmounts(values: PayslipValues): boolean {
  return PAYSLIP_FIELDS.some((f) => amountOf(values, f.id) > 0);
}

export function checkPf(values: PayslipValues, period: PayPeriod): PfCheck {
  const wage = amountOf(values, "basic") + amountOf(values, "da");
  const entered = amountOf(values, "employeePf");
  const expectedOnFullWage = employeePf(wage * 12, "full-basic").monthly;
  let ceiling = DEFAULT_PF_ASSUMPTIONS.statutoryWageCeilingMonthly;
  let expectedOnCeiling = employeePf(wage * 12, "statutory-ceiling").monthly;
  if (period === "until-aug-2026") {
    ceiling = HISTORICAL_PF_ASSUMPTIONS.statutoryWageCeilingMonthly;
    expectedOnCeiling = computeEmployeePfMonthly(wage, HISTORICAL_PF_ASSUMPTIONS);
  } else if (period === "sep-2026") {
    expectedOnCeiling = computeEmployeePfFy2026Annual(wage).september;
  }

  let status: PfCheck["status"];
  if (wage === 0) status = "not-checked";
  else if (entered === 0) status = "not-deducted";
  else {
    const onCeiling = close(entered, expectedOnCeiling);
    const onFull = close(entered, expectedOnFullWage);
    status = onCeiling && onFull ? "matches-both" : onCeiling ? "matches-ceiling" : onFull ? "matches-full" : "differs";
  }
  return { status, wage, ceiling, expectedOnCeiling, expectedOnFullWage, entered };
}

function checkGross(values: PayslipValues): GrossCheck {
  const earningsTotal = sumBy(values, (f) => f.group === "earning");
  const printedGross = printed(values, "grossPay");
  if (printedGross === null || earningsTotal === 0) {
    return { status: "not-checked", earningsTotal, printedGross, difference: null, interpretation: null };
  }
  const lop = amountOf(values, "lossOfPay");
  const reimbursements = amountOf(values, "reimbursements");
  const candidates: [GrossInterpretation, number, boolean][] = [
    ["all", earningsTotal, true],
    ["after-loss-of-pay", earningsTotal - lop, lop > 0],
    ["excluding-reimbursements", earningsTotal - reimbursements, reimbursements > 0],
    ["excluding-reimbursements-after-loss-of-pay", earningsTotal - reimbursements - lop, lop > 0 && reimbursements > 0],
  ];
  const found = candidates.find(([, total, applies]) => applies && close(total, printedGross));
  return {
    status: found ? "match" : "mismatch",
    earningsTotal,
    printedGross,
    difference: printedGross - earningsTotal,
    interpretation: found ? found[0] : null,
  };
}

type NetCandidate = { net: number; deductions: number; notes: string[]; employerPfInferred: boolean };

function checkNet(
  values: PayslipValues,
  gross: GrossCheck,
  options: AnalyseOptions
): { net: NetCheck; employerPfDeducted: boolean } {
  const grossUsed = gross.printedGross ?? gross.earningsTotal;
  const printedNet = printed(values, "netPay");
  const lop = amountOf(values, "lossOfPay");
  const reimbursements = amountOf(values, "reimbursements");
  const employerPfAmount = amountOf(values, "employerPf");
  const listed = options.employerPfListedAsDeduction && employerPfAmount > 0;
  const lopInGross = gross.interpretation?.endsWith("after-loss-of-pay") ?? false;
  const reimbursementsOutsideGross = gross.interpretation?.startsWith("excluding-reimbursements") ?? false;
  const standard =
    amountOf(values, "employeePf") +
    amountOf(values, "professionalTax") +
    amountOf(values, "incomeTax") +
    amountOf(values, "otherDeductions") +
    (listed ? employerPfAmount : 0);

  // Payslips differ in layout, so try each consistent reading; the first is the default.
  const candidates: NetCandidate[] = [];
  const add = (lopDeducted: number, addReimbursements: boolean, inferEmployerPf: boolean) => {
    const deductions = standard + lopDeducted + (inferEmployerPf ? employerPfAmount : 0);
    const notes: string[] = [];
    if (lop > 0 && lopInGross) notes.push("Printed gross is already after loss of pay, so it is not deducted again.");
    else if (lop > 0 && lopDeducted === 0) {
      notes.push("Net pay matches only without deducting loss of pay again: the earnings appear to be already reduced.");
    }
    if (addReimbursements) notes.push("Reimbursements sit outside printed gross and are added to net pay.");
    candidates.push({
      net: grossUsed - deductions + (addReimbursements ? reimbursements : 0),
      deductions,
      notes,
      employerPfInferred: inferEmployerPf,
    });
  };
  const defaultLop = lopInGross ? 0 : lop;
  const lopOptions = defaultLop > 0 ? [defaultLop, 0] : [0];
  const reimbursementOptions = reimbursementsOutsideGross && reimbursements > 0 ? [false, true] : [false];
  const employerOptions = !listed && employerPfAmount > 0 ? [false, true] : [false];
  for (const infer of employerOptions) {
    for (const lopDeducted of lopOptions) {
      for (const addReimbursements of reimbursementOptions) add(lopDeducted, addReimbursements, infer);
    }
  }

  const match = printedNet === null ? undefined : candidates.find((c) => close(c.net, printedNet));
  const chosen = match ?? candidates[0];
  const canCheck = printedNet !== null && grossUsed > 0;
  return {
    employerPfDeducted: listed || (match?.employerPfInferred ?? false),
    net: {
      status: !canCheck ? "not-checked" : match ? "match" : "mismatch",
      grossUsed,
      deductionsTotal: chosen.deductions,
      computedNet: chosen.net,
      printedNet,
      difference: canCheck ? printedNet - chosen.net : null,
      notes: canCheck && match ? chosen.notes : [],
    },
  };
}

function checkBank(values: PayslipValues, net: NetCheck): BankCheck {
  const bankCredit = printed(values, "bankCredit");
  const referenceLabel = net.printedNet !== null ? "printed net pay" : "calculated net pay";
  const reference = net.printedNet ?? (net.grossUsed > 0 ? net.computedNet : null);
  if (bankCredit === null || reference === null) {
    return { status: "not-checked", bankCredit, reference, referenceLabel, difference: null, includesReimbursements: false };
  }
  const reimbursements = amountOf(values, "reimbursements");
  const includesReimbursements =
    !close(bankCredit, reference) && reimbursements > 0 && close(bankCredit, reference + reimbursements);
  return {
    status: close(bankCredit, reference) || includesReimbursements ? "match" : "mismatch",
    bankCredit,
    reference,
    referenceLabel,
    difference: bankCredit - reference,
    includesReimbursements,
  };
}

export function analysePayslip(values: PayslipValues, options: AnalyseOptions): PayslipAnalysis {
  const gross = checkGross(values);
  const { net, employerPfDeducted } = checkNet(values, gross, options);
  const bank = checkBank(values, net);
  const pf = checkPf(values, options.period);

  const recurringMonthly = sumBy(values, (f) => f.group === "earning" && f.recurrence === "recurring");
  const oneTimeEarnings = sumBy(values, (f) => f.group === "earning" && f.recurrence === "one-time");
  const reimbursements = amountOf(values, "reimbursements");
  const annualisedRecurringGross = recurringMonthly * 12;

  const flags: PayslipFlag[] = [];
  const questions: string[] = [];
  const flag = (id: string, message: string, question?: string) => {
    flags.push({ id, message });
    if (question) questions.push(question);
  };

  if (gross.status === "mismatch" && gross.difference !== null) {
    flag(
      "gross-mismatch",
      `Earnings entered and printed gross differ by ${formatInr(Math.abs(gross.difference))}.`,
      `The earning lines add to ${formatInr(gross.earningsTotal)} but gross pay shows ${formatInr(gross.printedGross ?? 0)}. Which line explains the difference?`
    );
  }
  if (net.status === "mismatch" && net.difference !== null) {
    flag(
      "net-mismatch",
      `Printed net pay differs from gross minus deductions by ${formatInr(Math.abs(net.difference))}.`,
      `Gross minus the listed deductions is ${formatInr(net.computedNet)} but net pay shows ${formatInr(net.printedNet ?? 0)}. Is there a deduction or payment that is not listed?`
    );
  }
  if (bank.status === "mismatch" && bank.difference !== null) {
    flag(
      "bank-mismatch",
      `Bank credit is ${formatInr(Math.abs(bank.difference))} ${bank.difference < 0 ? "less" : "more"} than the ${bank.referenceLabel}.`,
      `My bank credit was ${formatInr(bank.bankCredit ?? 0)} against ${formatInr(bank.reference ?? 0)} on the payslip. Was part of the pay held, recovered or paid separately?`
    );
  }
  if (pf.status === "differs") {
    flag(
      "pf-differs",
      "Employee PF does not match 12% of either the capped or the full Basic + DA.",
      `PF deducted is ${formatInr(pf.entered)}. 12% on the wage ceiling would be ${formatInr(pf.expectedOnCeiling)} and on full Basic + DA ${formatInr(pf.expectedOnFullWage)}. What PF wage and rate is payroll using?`
    );
  }
  if (pf.status === "not-deducted") {
    flag(
      "pf-missing",
      "No employee PF was entered although there is Basic pay.",
      "No employee PF appears on my payslip. Am I treated as not covered by EPF, and on what basis?"
    );
  }
  if (employerPfDeducted) {
    flag(
      "employer-pf-deducted",
      "Employer PF appears to be taken out of this month’s pay.",
      "Employer PF is shown as a deduction. Is it part of my agreed CTC, and is it already included in gross pay?"
    );
  }
  const professionalTax = amountOf(values, "professionalTax");
  if (professionalTax > PROFESSIONAL_TAX_ANNUAL_CAP) {
    flag(
      "pt-high",
      "Professional tax for one month is above the ₹2,500 annual limit.",
      "Professional tax this month is above the yearly limit of ₹2,500. Can you confirm the amount?"
    );
  }
  const incomeTax = amountOf(values, "incomeTax");
  if (incomeTax > 0) {
    questions.push(
      "Which tax regime and projected annual taxable income is my TDS based on, and does it include any previous employer income I declared?"
    );
  } else if (
    annualisedRecurringGross > 0 &&
    computeSalaryLiability({ regime: "new", salaryIncome: annualisedRecurringGross }).total > 0
  ) {
    flag(
      "tds-missing",
      "No income tax was entered, although recurring pay on a full-year basis would usually attract tax.",
      "No income tax was deducted this month. Is that consistent with my chosen regime and projected annual income?"
    );
  }
  if (amountOf(values, "lossOfPay") > 0) {
    questions.push("How many loss-of-pay days were applied, and for which dates?");
  }
  if (amountOf(values, "arrears") > 0) {
    questions.push("Which months and which revision do the arrears relate to?");
  }
  if (amountOf(values, "otherDeductions") > 0) {
    questions.push("Please itemise the other deductions and say which of them will repeat.");
  }

  const components = PAYSLIP_FIELDS.filter((f) => f.group !== "printed" && amountOf(values, f.id) > 0).map((f) => ({
    ...f,
    amount: amountOf(values, f.id),
  }));

  return {
    components,
    gross,
    net,
    bank,
    pf,
    recurringMonthly,
    oneTimeEarnings,
    reimbursements,
    annualisedRecurringGross,
    employerPfDeducted,
    flags,
    questions,
  };
}

export type ComparisonRow = {
  field: PayslipFieldId;
  label: string;
  previous: number;
  current: number;
  change: number;
  /** Null when the earlier amount is zero. */
  percent: number | null;
};

/** Line-by-line change between an earlier payslip and the current one. */
export function comparePayslips(previous: PayslipValues, current: PayslipValues): ComparisonRow[] {
  return PAYSLIP_FIELDS.flatMap((f) => {
    const before = amountOf(previous, f.id);
    const after = amountOf(current, f.id);
    if (before === 0 && after === 0) return [];
    return [{ field: f.id, label: f.label, previous: before, current: after, change: after - before, percent: percentChange(before, after) }];
  });
}
