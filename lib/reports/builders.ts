/**
 * Report builders: plain numbers in, typed Report out. Pure.
 *
 * Salary and tax figures come from the shared engines. Reports whose engine
 * belongs to another tool (payslip, relocation, resignation, annual summary)
 * work from labelled rows and only add them up.
 */

import { computeFinalSettlement } from "@/lib/calculators/final-settlement";
import { compareOffers } from "@/lib/calculators/offer-comparison";
import { computeSalaryHike } from "@/lib/calculators/salary-hike";
import { PF_OFFICIAL_SOURCE } from "@/lib/config/pf";
import { DEFAULT_PROFESSIONAL_TAX_ANNUAL_ESTIMATE } from "@/lib/config/professional-tax";
import { MAX_AMOUNT, percentChange } from "@/lib/financial/money";
import type { NegotiationInput, NegotiationResult } from "@/lib/financial/negotiation/analysis";
import type { NegotiationTemplates } from "@/lib/financial/negotiation/templates";
import {
  DEFAULT_BASIC_SHARE_OF_CTC,
  evaluatePackage,
  splitCtc,
  type PfMode,
} from "@/lib/financial/salary/package";
import { computeSalaryLiability } from "@/lib/financial/tax/liability";
import type { TaxRegime } from "@/types/salary";
import {
  createReport,
  inr,
  percent,
  signedInr,
  text,
  type Report,
  type ReportMeta,
  type ReportRow,
  type ReportSource,
} from "./model";

export type ReportPfMode = Exclude<PfMode, "custom">;
export type LabelledAmount = { label: string; amount: number };

const TAX_SOURCE: ReportSource = {
  label: "Income Tax Department — income from salary",
  url: "https://www.incometaxindia.gov.in/income-from-salary",
};
const PF_SOURCE: ReportSource = { label: "PIB — EPF wage ceiling", url: PF_OFFICIAL_SOURCE };

const SALARY_LIMITATIONS = [
  "Resident individual below 60; special-rate income, perquisites and senior-citizen slabs are not modelled.",
  "Monthly figures spread annual tax evenly over 12 months; actual TDS can differ by month.",
  "Variable pay is not guaranteed.",
];

function requireAmount(value: number, label: string, { positive = false } = {}): number {
  if (!Number.isFinite(value) || value < 0 || value > MAX_AMOUNT) {
    throw new RangeError(`${label} must be between 0 and ${MAX_AMOUNT}.`);
  }
  if (positive && value === 0) throw new RangeError(`${label} must be more than zero.`);
  return value;
}

function sumRows(rows: readonly LabelledAmount[], group: string): number {
  return rows.reduce((total, row) => total + requireAmount(row.amount, `${group}: ${row.label}`), 0);
}

const amountRows = (rows: readonly LabelledAmount[]) =>
  rows.map((row) => ({ label: row.label, cells: [inr(row.amount)] }));

const regimeLabel = (regime: TaxRegime) => (regime === "new" ? "New regime" : "Old regime");

const PF_LABEL: Record<ReportPfMode, string> = {
  "statutory-ceiling": "12% of Basic, limited to the statutory wage ceiling",
  "full-basic": "12% of full Basic",
  none: "No PF",
};

export type StructureSettings = {
  regime: TaxRegime;
  pfMode?: ReportPfMode;
  professionalTax?: number;
};

export type SalaryFigures = { annualCtc: number; variableTarget?: number; basicAnnual?: number };

function evaluateSalary(figures: SalaryFigures, settings: StructureSettings, label: string) {
  const ctc = requireAmount(figures.annualCtc, `${label} CTC`, { positive: true });
  const variableTarget = requireAmount(figures.variableTarget ?? 0, `${label} variable pay`);
  if (variableTarget > ctc) throw new RangeError(`${label} variable pay cannot exceed CTC.`);
  const pfMode = settings.pfMode ?? "statutory-ceiling";
  const professionalTax = requireAmount(
    settings.professionalTax ?? DEFAULT_PROFESSIONAL_TAX_ANNUAL_ESTIMATE,
    "Professional tax"
  );
  const split = splitCtc({
    annualCtc: ctc,
    variableTarget,
    basic: figures.basicAnnual === undefined ? undefined : requireAmount(figures.basicAnnual, `${label} Basic`),
    pfMode,
  });
  const result = evaluatePackage(
    { fixedGross: split.fixedGross, variableTarget, basic: split.basic, pfMode, regime: settings.regime, professionalTax },
    100
  );
  return { ctc, variableTarget, split, result, pfMode, professionalTax };
}

function salaryAssumptions(settings: StructureSettings, basicEntered: boolean): string[] {
  const pfMode = settings.pfMode ?? "statutory-ceiling";
  return [
    `${regimeLabel(settings.regime)}, Tax Year 2026–27 slabs, with standard deduction and cess.`,
    `Employee PF: ${PF_LABEL[pfMode]}. Employer PF is assumed to be the same amount and inside CTC.`,
    basicEntered
      ? "Basic is as entered."
      : `Basic is assumed to be ${DEFAULT_BASIC_SHARE_OF_CTC * 100}% of CTC.`,
    "Gratuity accrual (15/26 of a month’s Basic per year) is assumed to be inside CTC.",
    `Professional tax: ₹${(settings.professionalTax ?? DEFAULT_PROFESSIONAL_TAX_ANNUAL_ESTIMATE).toLocaleString("en-IN")} a year.`,
    "Variable pay is shown at 100% of target.",
  ];
}

/* ─── Salary breakdown ─────────────────────────────────────────────────────── */

export type SalaryBreakdownReportInput = SalaryFigures & StructureSettings;

export function buildSalaryBreakdownReport(input: SalaryBreakdownReportInput, meta: ReportMeta): Report {
  const { ctc, variableTarget, split, result, professionalTax } = evaluateSalary(input, input, "Annual");
  const employeePfAnnual = result.annualEmployeePf;
  return createReport(meta, {
    type: "salary-breakdown",
    title: "Salary breakdown report",
    inputs: [
      { label: "Annual CTC", value: inr(ctc) },
      { label: "Target variable pay", value: inr(variableTarget) },
      { label: "Tax regime", value: text(regimeLabel(input.regime)) },
    ],
    summary: [
      { label: "Monthly take-home (fixed pay)", value: inr(result.monthlyTakeHome) },
      { label: "Annual cash incl. variable at target", value: inr(result.annualCash) },
      { label: "Estimated income tax for the year", value: inr(result.annualTax) },
    ],
    tables: [
      {
        title: "What the CTC is made of (annual)",
        columns: ["Amount"],
        rows: [
          { label: "Fixed cash salary", cells: [inr(split.fixedGross)] },
          { label: "Target variable pay", cells: [inr(variableTarget)] },
          { label: "Employer PF", cells: [inr(split.employerPf)] },
          { label: "Gratuity accrual", cells: [inr(split.gratuity)] },
          { label: "Total CTC", cells: [inr(ctc)] },
        ],
      },
      {
        title: "Fixed pay to bank credit",
        columns: ["Monthly", "Annual"],
        rows: [
          { label: "Fixed gross", cells: [inr(result.monthlyGross), inr(result.monthlyGross * 12)] },
          { label: "Employee PF", cells: [inr(result.monthlyPf), inr(employeePfAnnual)] },
          { label: "Professional tax", cells: [inr(result.monthlyProfessionalTax), inr(result.monthlyProfessionalTax * 12)] },
          { label: "Income tax on fixed pay", cells: [inr(result.monthlyTax), inr(result.monthlyTax * 12)] },
          { label: "Take-home", cells: [inr(result.monthlyTakeHome), inr(result.annualFixedTakeHome)] },
        ],
      },
    ],
    bars: [
      {
        title: "Where the annual CTC goes",
        bars: [
          { label: "Fixed take-home", value: result.annualFixedTakeHome },
          { label: "Variable after tax", value: result.variableNet },
          { label: "Income tax", value: result.annualTax },
          { label: "Employee and employer PF", value: employeePfAnnual + split.employerPf },
          { label: "Gratuity accrual", value: split.gratuity },
          { label: "Professional tax", value: professionalTax },
        ],
      },
    ],
    assumptions: salaryAssumptions(input, input.basicAnnual !== undefined),
    checklist: [
      "Compare Basic, PF and variable pay here with your written salary breakup.",
      "Ask payroll which regime and declarations they are using for TDS.",
      "Check when variable pay is paid and how it is measured.",
    ],
    limitations: SALARY_LIMITATIONS,
    sources: [TAX_SOURCE, PF_SOURCE],
  });
}

/* ─── Appraisal ────────────────────────────────────────────────────────────── */

export type AppraisalReportInput = StructureSettings & {
  current: SalaryFigures;
  revised: SalaryFigures;
};

export function buildAppraisalReport(input: AppraisalReportInput, meta: ReportMeta): Report {
  const current = evaluateSalary(input.current, input, "Current");
  const revised = evaluateSalary(input.revised, input, "Revised");
  const hike = computeSalaryHike({ oldAnnualCtc: current.ctc, newAnnualCtc: revised.ctc });
  const monthlyChange = revised.result.monthlyTakeHome - current.result.monthlyTakeHome;

  const row = (label: string, from: number, to: number) => ({
    label,
    cells: [inr(from), inr(to), signedInr(to - from)],
  });

  return createReport(meta, {
    type: "appraisal",
    title: "Appraisal report",
    inputs: [
      { label: "Current CTC", value: inr(current.ctc) },
      { label: "Revised CTC", value: inr(revised.ctc) },
      { label: "Tax regime", value: text(regimeLabel(input.regime)) },
    ],
    summary: [
      { label: "CTC change", value: percent(hike.percentIncrease) },
      {
        label: "Fixed take-home change",
        value: percent(percentChange(current.result.monthlyTakeHome, revised.result.monthlyTakeHome)),
      },
      { label: "Monthly take-home change", value: signedInr(monthlyChange) },
    ],
    tables: [
      {
        title: "Before and after",
        columns: ["Current", "Revised", "Change"],
        rows: [
          row("Annual CTC", current.ctc, revised.ctc),
          row("Fixed cash salary", current.split.fixedGross, revised.split.fixedGross),
          row("Target variable pay", current.variableTarget, revised.variableTarget),
          row("Income tax for the year", current.result.annualTax, revised.result.annualTax),
          row("Monthly take-home", current.result.monthlyTakeHome, revised.result.monthlyTakeHome),
          row("Annual cash at target", current.result.annualCash, revised.result.annualCash),
        ],
      },
    ],
    bars: [
      {
        title: "Monthly take-home",
        bars: [
          { label: "Current", value: current.result.monthlyTakeHome },
          { label: "Revised", value: revised.result.monthlyTakeHome },
        ],
      },
    ],
    assumptions: salaryAssumptions(
      input,
      input.current.basicAnnual !== undefined && input.revised.basicAnnual !== undefined
    ),
    checklist: [
      "Get the revised breakup in writing and note the effective date.",
      "Confirm whether arrears will be paid if the revision is backdated.",
      "Check whether the variable target or measurement changed along with the CTC.",
    ],
    limitations: [...SALARY_LIMITATIONS, "Inflation is not adjusted for. Use the real salary hike calculator for that."],
    sources: [TAX_SOURCE, PF_SOURCE],
  });
}

/* ─── Offer comparison ─────────────────────────────────────────────────────── */

export type OfferReportOffer = SalaryFigures & { label: string; joiningBonus?: number };

export type OfferComparisonReportInput = StructureSettings & { offers: OfferReportOffer[] };

export function buildOfferComparisonReport(input: OfferComparisonReportInput, meta: ReportMeta): Report {
  if (input.offers.length < 2 || input.offers.length > 3) {
    throw new RangeError("Compare two or three offers.");
  }
  const offers = input.offers.map((offer) => ({
    label: offer.label,
    joiningBonus: requireAmount(offer.joiningBonus ?? 0, `${offer.label} joining bonus`),
    ...evaluateSalary(offer, input, offer.label),
  }));
  const ranking = compareOffers({
    offers: offers.map((o, index) => ({
      id: String(index),
      label: o.label,
      annualCtc: o.ctc,
      estimatedInHandMonthly: o.result.monthlyTakeHome,
    })),
  });

  const row = (label: string, pick: (offer: (typeof offers)[number]) => number) => ({
    label,
    cells: offers.map((o) => inr(pick(o))),
  });

  return createReport(meta, {
    type: "offer-comparison",
    title: "Offer comparison report",
    inputs: offers.map((o) => ({ label: `${o.label} CTC`, value: inr(o.ctc) })),
    summary: [
      { label: "Highest CTC", value: text(ranking.bestByCtc) },
      { label: "Highest monthly take-home", value: text(ranking.bestByInHand) },
    ],
    tables: [
      {
        title: "Side by side",
        columns: offers.map((o) => o.label),
        rows: [
          row("Annual CTC", (o) => o.ctc),
          row("Fixed cash salary", (o) => o.split.fixedGross),
          row("Target variable pay", (o) => o.variableTarget),
          row("Employer PF and gratuity", (o) => o.split.employerPf + o.split.gratuity),
          row("Income tax for the year", (o) => o.result.annualTax),
          row("Monthly take-home", (o) => o.result.monthlyTakeHome),
          row("Annual cash at target", (o) => o.result.annualCash),
          row("Joining bonus (one-time, before tax)", (o) => o.joiningBonus),
        ],
        note: "Joining bonus is taxable, paid once and may be recoverable. It is not included in take-home or annual cash.",
      },
    ],
    bars: [
      { title: "Monthly take-home", bars: offers.map((o) => ({ label: o.label, value: o.result.monthlyTakeHome })) },
      { title: "Annual CTC", bars: offers.map((o) => ({ label: o.label, value: o.ctc })) },
    ],
    assumptions: salaryAssumptions(input, input.offers.every((o) => o.basicAnnual !== undefined)),
    checklist: [
      "Ask each employer for a written component-wise breakup.",
      "Check variable pay conditions and joining bonus repayment terms.",
      "Compare rent and commute for each work location separately.",
      "Check notice period, probation terms and leave policy.",
    ],
    limitations: [...SALARY_LIMITATIONS, "Role, growth, stability and benefits are not scored."],
    sources: [TAX_SOURCE, PF_SOURCE],
  });
}

/* ─── Relocation (labelled rows) ───────────────────────────────────────────── */

export type RelocationReportInput = {
  currentLabel: string;
  proposedLabel: string;
  currentMonthlyTakeHome: number;
  proposedMonthlyTakeHome: number;
  currentMonthlyCosts: LabelledAmount[];
  proposedMonthlyCosts: LabelledAmount[];
  oneOffCosts: LabelledAmount[];
};

export function buildRelocationReport(input: RelocationReportInput, meta: ReportMeta): Report {
  const currentPay = requireAmount(input.currentMonthlyTakeHome, "Current take-home");
  const proposedPay = requireAmount(input.proposedMonthlyTakeHome, "Proposed take-home");
  const currentCosts = sumRows(input.currentMonthlyCosts, input.currentLabel);
  const proposedCosts = sumRows(input.proposedMonthlyCosts, input.proposedLabel);
  const oneOff = sumRows(input.oneOffCosts, "One-off cost");
  const currentSurplus = currentPay - currentCosts;
  const proposedSurplus = proposedPay - proposedCosts;
  const gain = proposedSurplus - currentSurplus;
  const recovery =
    oneOff === 0 ? "Nothing to recover" : gain > 0 ? `${Math.ceil(oneOff / gain)} months` : "Not recovered from monthly surplus";

  const labels = [...new Set([...input.currentMonthlyCosts, ...input.proposedMonthlyCosts].map((r) => r.label))];
  const amountFor = (rows: LabelledAmount[], label: string) =>
    rows.filter((r) => r.label === label).reduce((total, r) => total + r.amount, 0);

  return createReport(meta, {
    type: "relocation",
    title: "Relocation report",
    summary: [
      { label: "Change in monthly surplus", value: signedInr(gain) },
      { label: "One-off moving costs", value: inr(oneOff) },
      { label: "Time to recover moving costs", value: text(recovery) },
    ],
    tables: [
      {
        title: "Monthly position",
        columns: [input.currentLabel, input.proposedLabel],
        rows: [
          { label: "Take-home", cells: [inr(currentPay), inr(proposedPay)] },
          ...labels.map((label) => ({
            label,
            cells: [inr(amountFor(input.currentMonthlyCosts, label)), inr(amountFor(input.proposedMonthlyCosts, label))],
          })),
          { label: "Total costs", cells: [inr(currentCosts), inr(proposedCosts)] },
          { label: "Surplus", cells: [inr(currentSurplus), inr(proposedSurplus)] },
        ],
      },
      { title: "One-off moving costs", columns: ["Amount"], rows: amountRows(input.oneOffCosts) },
    ],
    bars: [
      {
        title: "Monthly costs",
        bars: [
          { label: input.currentLabel, value: currentCosts },
          { label: input.proposedLabel, value: proposedCosts },
        ],
      },
    ],
    assumptions: ["Take-home and costs are the figures entered; no city averages are applied."],
    checklist: [
      "Confirm relocation support, what it covers and any repayment condition.",
      "Check rent deposit, brokerage and lock-in before signing a lease.",
    ],
    limitations: ["Tax on relocation reimbursements depends on how the employer pays them and is not modelled."],
  });
}

/* ─── Payslip explanation (labelled rows) ──────────────────────────────────── */

export type PayslipLine = LabelledAmount & { explanation?: string };

export type PayslipReportInput = {
  payPeriodLabel: string;
  earnings: PayslipLine[];
  deductions: PayslipLine[];
  netPayOnSlip?: number;
};

export function buildPayslipReport(input: PayslipReportInput, meta: ReportMeta): Report {
  const gross = sumRows(input.earnings, "Earning");
  const deducted = sumRows(input.deductions, "Deduction");
  const net = gross - deducted;
  const summary: ReportRow[] = [
    { label: "Gross earnings", value: inr(gross) },
    { label: "Total deductions", value: inr(deducted) },
    { label: "Net pay (earnings less deductions)", value: inr(net) },
  ];
  if (input.netPayOnSlip !== undefined) {
    const stated = requireAmount(input.netPayOnSlip, "Net pay on slip");
    summary.push({ label: "Difference from net pay on slip", value: signedInr(stated - net) });
  }
  const lines = (rows: PayslipLine[]) =>
    rows.map((r) => ({ label: r.label, cells: [inr(r.amount), text(r.explanation ?? "Ask payroll what this covers.")] }));

  return createReport(meta, {
    type: "payslip-explanation",
    title: "Payslip explanation",
    inputs: [{ label: "Pay period", value: text(input.payPeriodLabel) }],
    summary,
    tables: [
      { title: "Earnings", columns: ["Amount", "What it is"], rows: lines(input.earnings) },
      { title: "Deductions", columns: ["Amount", "What it is"], rows: lines(input.deductions) },
    ],
    bars: [{ title: "Deductions compared", bars: input.deductions.map((d) => ({ label: d.label, value: d.amount })) }],
    checklist: [
      "Match PF deducted here with your EPFO passbook.",
      "Ask payroll for the working behind any line you cannot explain.",
    ],
    limitations: ["Component names and rules differ between employers."],
    sources: [PF_SOURCE],
  });
}

/* ─── Job-switch tax worksheet ─────────────────────────────────────────────── */

export type JobSwitchReportInput = {
  regime: TaxRegime;
  employers: { label: string; salaryIncome: number; tdsDeducted: number }[];
  otherIncome?: number;
  section80CAmounts?: number;
  otherOldRegimeDeductions?: number;
};

export function buildJobSwitchTaxReport(input: JobSwitchReportInput, meta: ReportMeta): Report {
  if (input.employers.length === 0) throw new RangeError("Add at least one employer.");
  const salary = input.employers.reduce((t, e) => t + requireAmount(e.salaryIncome, `${e.label} salary`), 0);
  const tds = input.employers.reduce((t, e) => t + requireAmount(e.tdsDeducted, `${e.label} TDS`), 0);
  const otherIncome = requireAmount(input.otherIncome ?? 0, "Other income");
  const liability = computeSalaryLiability({
    regime: input.regime,
    salaryIncome: salary,
    otherIncome,
    section80CAmounts: requireAmount(input.section80CAmounts ?? 0, "Section 123 amounts"),
    otherOldRegimeDeductions: requireAmount(input.otherOldRegimeDeductions ?? 0, "Other deductions"),
  });
  const balance = liability.total - tds;

  return createReport(meta, {
    type: "job-switch-tax",
    title: "Job switch tax worksheet",
    inputs: [
      { label: "Tax regime", value: text(regimeLabel(input.regime)) },
      { label: "Other income at slab rates", value: inr(otherIncome) },
    ],
    summary: [
      { label: "Estimated tax on combined income", value: inr(liability.total) },
      { label: "TDS already deducted", value: inr(tds) },
      {
        label: balance >= 0 ? "Estimated tax still to be paid" : "Estimated excess TDS",
        value: inr(Math.abs(balance)),
      },
    ],
    tables: [
      {
        title: "By employer",
        columns: ["Taxable salary", "TDS"],
        rows: [
          ...input.employers.map((e) => ({ label: e.label, cells: [inr(e.salaryIncome), inr(e.tdsDeducted)] })),
          { label: "Total", cells: [inr(salary), inr(tds)] },
        ],
      },
      {
        title: "Combined tax working",
        columns: ["Amount"],
        rows: [
          { label: "Salary from all employers", cells: [inr(salary)] },
          { label: "Standard deduction (once)", cells: [inr(liability.standardDeduction)] },
          { label: "Other deductions", cells: [inr(liability.deductions)] },
          { label: "Taxable income", cells: [inr(liability.taxableIncome)] },
          { label: "Tax at slab rates", cells: [inr(liability.slabTax)] },
          { label: "Rebate", cells: [inr(liability.rebate)] },
          { label: "Surcharge", cells: [inr(liability.surcharge)] },
          { label: "Cess", cells: [inr(liability.cess)] },
          { label: "Total tax", cells: [inr(liability.total)] },
        ],
      },
    ],
    assumptions: [
      `${regimeLabel(input.regime)}, Tax Year 2026–27. The standard deduction is allowed once across employers.`,
      "Interest for late or short payment of tax is not calculated.",
    ],
    checklist: [
      "Give the new employer your previous salary and TDS details (Form 122).",
      "Check the combined TDS against your tax credit statement.",
      "If tax is short, ask payroll to adjust TDS or pay advance tax.",
    ],
    limitations: ["Special-rate income such as capital gains is not included."],
    sources: [TAX_SOURCE],
  });
}

/* ─── Resignation readiness (labelled rows) ────────────────────────────────── */

export type ResignationReportInput = {
  availableFunds: LabelledAmount[];
  monthlyExpenses: LabelledAmount[];
  settlementCredits: LabelledAmount[];
  settlementDeductions: LabelledAmount[];
};

export function buildResignationReport(input: ResignationReportInput, meta: ReportMeta): Report {
  const funds = sumRows(input.availableFunds, "Funds");
  const expenses = sumRows(input.monthlyExpenses, "Expense");
  sumRows(input.settlementCredits, "Settlement credit");
  sumRows(input.settlementDeductions, "Settlement deduction");
  const settlement = computeFinalSettlement({
    lines: input.settlementCredits.map((r, i) => ({ id: `c${i}`, label: r.label, amount: r.amount })),
    deductions: input.settlementDeductions.map((r, i) => ({ id: `d${i}`, label: r.label, amount: r.amount })),
  });
  const withSettlement = Math.max(0, funds + settlement.netSettlement);
  // If the settlement is late, money owed to the employer is still assumed payable.
  const delayed = Math.max(0, funds + Math.min(0, settlement.netSettlement));
  const months = (cash: number) =>
    text(expenses > 0 ? `${(Math.floor((cash / expenses) * 10) / 10).toLocaleString("en-IN")} months` : "n/a");

  return createReport(meta, {
    type: "resignation-readiness",
    title: "Resignation readiness report",
    summary: [
      { label: "Runway if settlement arrives", value: months(withSettlement) },
      { label: "Runway before settlement arrives", value: months(delayed) },
      { label: "Estimated net settlement", value: inr(settlement.netSettlement) },
    ],
    tables: [
      { title: "Funds available now", columns: ["Amount"], rows: amountRows(input.availableFunds) },
      { title: "Monthly expenses", columns: ["Amount"], rows: amountRows(input.monthlyExpenses) },
      { title: "Final settlement credits", columns: ["Amount"], rows: amountRows(input.settlementCredits) },
      { title: "Final settlement deductions", columns: ["Amount"], rows: amountRows(input.settlementDeductions) },
    ],
    bars: [
      { title: "Monthly expenses compared", bars: input.monthlyExpenses.map((r) => ({ label: r.label, value: r.amount })) },
    ],
    assumptions: [
      "Expenses stay flat and there is no new income.",
      "Settlement amounts are the figures entered; tax on them is not calculated.",
    ],
    checklist: [
      "Confirm your notice period and buyout terms in writing.",
      "Ask when final settlement is paid and what is deducted.",
      "Arrange health cover before employer insurance ends.",
      "Note any bonus, variable pay or training bond affected by your exit date.",
    ],
    limitations: ["This is cash arithmetic, not a recommendation to resign or stay."],
  });
}

/* ─── Negotiation pack ─────────────────────────────────────────────────────── */

export type NegotiationReportInput = {
  input: NegotiationInput;
  result: NegotiationResult;
  templates: NegotiationTemplates;
};

export function buildNegotiationPackReport(
  { input, result, templates }: NegotiationReportInput,
  meta: ReportMeta
): Report {
  const columns = [
    { label: "Current", snapshot: result.current },
    { label: "Offered", snapshot: result.proposed },
    { label: "Your ask", snapshot: result.ask },
    ...(result.competing ? [{ label: "Other offer", snapshot: result.competing }] : []),
  ];
  const row = (label: string, pick: (s: NegotiationResult["current"]) => number) => ({
    label,
    cells: columns.map((c) => inr(pick(c.snapshot))),
  });
  const summary: ReportRow[] = [
    { label: "CTC to ask for", value: inr(result.ask.ctc) },
    { label: "Monthly take-home change at your ask", value: signedInr(result.monthly.askVsCurrent) },
    { label: "Monthly take-home change at the offer", value: signedInr(result.monthly.proposedVsCurrent) },
  ];
  if (result.requiredCtcForTarget !== null) {
    summary.push({ label: "CTC needed for your take-home target", value: inr(result.requiredCtcForTarget) });
  }
  if (result.breakEvenCtc !== null) {
    summary.push({ label: "CTC that matches today’s take-home", value: inr(result.breakEvenCtc) });
  }

  return createReport(meta, {
    type: "negotiation-pack",
    title: "Salary negotiation pack",
    inputs: [
      { label: "Current CTC", value: inr(input.currentCtc) },
      { label: "Offered CTC", value: inr(input.proposedCtc) },
      { label: "Tax regime", value: text(regimeLabel(input.regime)) },
    ],
    summary,
    tables: [
      {
        title: "Counter-offer comparison",
        columns: columns.map((c) => c.label),
        rows: [
          row("Annual CTC", (s) => s.ctc),
          row("Fixed cash salary", (s) => s.fixedGross),
          row("Target variable pay", (s) => s.variableTarget),
          row("Monthly take-home", (s) => s.monthlyTakeHome),
          row("Annual cash at chosen payout", (s) => s.annualCash),
        ],
      },
    ],
    bars: [
      {
        title: "Monthly take-home",
        bars: columns.map((c) => ({ label: c.label, value: c.snapshot.monthlyTakeHome })),
      },
    ],
    scenarios: result.alternatives.map((a) => ({
      name: a.label,
      description: a.description,
      rows: [
        { label: "Annual CTC", value: inr(a.ctc) },
        { label: "Joining bonus (before tax)", value: inr(a.joiningBonus) },
        { label: "Monthly take-home", value: inr(a.monthlyTakeHome) },
        { label: "First-year cash", value: inr(a.firstYearCash) },
      ],
    })),
    assumptions: [
      `${regimeLabel(input.regime)}, Tax Year 2026–27.`,
      `Employee PF: ${PF_LABEL[input.pfMode]}. Basic is ${input.basicSharePercent}% of CTC.`,
      `Variable pay: ${input.proposedVariablePercent}% of CTC in the offer, paid at ${input.variablePayoutPercent}% in annual cash.`,
      "Monthly take-home covers fixed pay only.",
    ],
    checklist: templates.hrChecklist,
    documents: [
      { title: "Negotiation email", body: templates.negotiationEmail },
      { title: "Follow-up message", body: templates.followUp },
      { title: "Joining bonus request", body: templates.joiningBonusRequest },
      { title: "Salary structure questions", body: templates.structureQuestions.map((q) => `• ${q}`).join("\n") },
    ],
    limitations: [...SALARY_LIMITATIONS, "The pack does not tell you what the market pays for a role."],
    sources: [TAX_SOURCE, PF_SOURCE],
  });
}

/* ─── Annual summary (labelled rows) ───────────────────────────────────────── */

export type AnnualSummaryReportInput = {
  periodLabel: string;
  earnings: LabelledAmount[];
  deductions: LabelledAmount[];
};

export function buildAnnualSummaryReport(input: AnnualSummaryReportInput, meta: ReportMeta): Report {
  const earned = sumRows(input.earnings, "Earning");
  const deducted = sumRows(input.deductions, "Deduction");
  return createReport(meta, {
    type: "annual-summary",
    title: "Annual salary summary",
    inputs: [{ label: "Period", value: text(input.periodLabel) }],
    summary: [
      { label: "Total earnings", value: inr(earned) },
      { label: "Total deductions", value: inr(deducted) },
      { label: "Net received", value: inr(earned - deducted) },
    ],
    tables: [
      { title: "Earnings", columns: ["Amount"], rows: amountRows(input.earnings) },
      { title: "Deductions", columns: ["Amount"], rows: amountRows(input.deductions) },
    ],
    bars: [
      { title: "Earnings compared", bars: input.earnings.map((r) => ({ label: r.label, value: r.amount })) },
      { title: "Deductions compared", bars: input.deductions.map((r) => ({ label: r.label, value: r.amount })) },
    ],
    checklist: ["Reconcile these totals with Form 16 and your tax credit statement."],
    limitations: ["The period is as entered and may not be the same as the April–March tax year."],
  });
}
