/** Label synonyms used to recognise lines in pasted or uploaded payslip text. */

import type { PayslipFieldId } from "./types";

/** "ignore" labels are recognised so their numbers are not mistaken for a field. */
export type LabelTarget = PayslipFieldId | "ignore";

const PF_WORDS = ["pf", "p f", "epf", "provident fund"];

const employerPfLabels = PF_WORDS.flatMap((pf) => [
  `employer ${pf}`,
  `employers ${pf}`,
  `employer s ${pf}`,
  `er ${pf}`,
  `company ${pf}`,
  `employer contribution ${pf}`,
  `employer contribution to ${pf}`,
  `employers contribution to ${pf}`,
  `employer s contribution to ${pf}`,
  `${pf} employer`,
  `${pf} employer contribution`,
  `${pf} employer s contribution`,
]);

const employeePfLabels = PF_WORDS.flatMap((pf) => [
  pf,
  `employee ${pf}`,
  `employees ${pf}`,
  `employee s ${pf}`,
  `ee ${pf}`,
  `employee contribution ${pf}`,
  `employee contribution to ${pf}`,
  `${pf} employee`,
  `${pf} employee contribution`,
  `${pf} contribution`,
  `${pf} deduction`,
]);

const BASE: Record<PayslipFieldId, string[]> = {
  basic: ["basic", "basic salary", "basic pay", "basic wage", "basic wages"],
  hra: ["hra", "h r a", "house rent", "house rent allowance"],
  da: ["da", "dearness allowance"],
  specialAllowance: ["special allowance", "special allow", "spl allowance", "spl allow", "special pay"],
  otherAllowances: [
    "allowance",
    "allowances",
    "other allowance",
    "other allowances",
    "conveyance",
    "conveyance allowance",
    "transport allowance",
    "medical allowance",
    "lta",
    "leave travel allowance",
    "education allowance",
    "city compensatory allowance",
    "cca",
    "meal allowance",
    "food allowance",
    "telephone allowance",
    "internet allowance",
  ],
  reimbursements: [
    "reimbursement",
    "reimbursements",
    "reimb",
    "fuel reimbursement",
    "telephone reimbursement",
    "internet reimbursement",
    "medical reimbursement",
    "lta reimbursement",
  ],
  bonus: [
    "bonus",
    "performance bonus",
    "joining bonus",
    "retention bonus",
    "statutory bonus",
    "incentive",
    "performance incentive",
    "performance pay",
    "variable pay",
    "ex gratia",
  ],
  arrears: ["arrear", "arrears", "salary arrears", "arrears of salary"],
  lossOfPay: ["loss of pay", "lop", "lwp", "leave without pay", "lop deduction", "loss of pay deduction"],
  employeePf: employeePfLabels,
  employerPf: employerPfLabels,
  professionalTax: ["professional tax", "profession tax", "prof tax", "p tax", "ptax", "pt"],
  incomeTax: ["income tax", "tds", "t d s", "tax deducted at source", "i tax", "itax", "withholding tax"],
  otherDeductions: [
    "other deduction",
    "other deductions",
    "vpf",
    "voluntary pf",
    "voluntary provident fund",
    "labour welfare fund",
    "lwf",
    "esi",
    "esic",
    "employee state insurance",
    "loan recovery",
    "salary advance",
    "advance recovery",
    "notice recovery",
    "recovery",
    "canteen",
    "canteen deduction",
    "insurance premium",
    "medical insurance",
    "group insurance",
    "nps",
    "employee nps",
  ],
  grossPay: ["gross", "gross pay", "gross salary", "gross earnings", "gross amount", "total gross", "total earnings"],
  netPay: [
    "net",
    "net pay",
    "net salary",
    "net payable",
    "net amount",
    "net amount payable",
    "net take home",
    "take home",
    "take home pay",
    "net pay credited",
    "net salary credited",
    "net pay credited to bank",
    "net salary credited to bank",
  ],
  bankCredit: [
    "bank credit",
    "actual bank credit",
    "amount credited",
    "amount credited to bank",
    "credited to bank",
    "salary credited",
    "amount transferred",
    "bank transfer amount",
  ],
};

const ARREAR_BASES = ["basic", "hra", "da", "special allowance", "spl allowance", "allowance", "bonus"];
const ARREAR_COMBINATIONS = ARREAR_BASES.flatMap((b) => [
  `${b} arrear`,
  `${b} arrears`,
  `arrear ${b}`,
  `arrears ${b}`,
]);

const IGNORED = [
  "total deduction",
  "total deductions",
  "gross deduction",
  "gross deductions",
  "taxable income",
  "net taxable income",
  "gross taxable income",
  "total taxable income",
  "gross total income",
  // Annual tax-computation lines are not this month's TDS.
  "total income tax",
  "annual income tax",
  "net income tax",
  "income tax payable",
  "income tax on total income",
  "annual gross",
  "annual ctc",
  "ctc",
  "ytd",
  "pf wage",
  "pf wages",
  "pf gross",
  "pf base",
  "gross wages",
  "esi wages",
  "esic wages",
  "employer nps",
  "employer contribution to nps",
  "employer esi",
  "employer esic",
  "employer lwf",
  "eps",
];

export type LabelDefinition = { target: LabelTarget; words: string };

export const LABEL_DEFINITIONS: readonly LabelDefinition[] = [
  ...(Object.entries(BASE) as [PayslipFieldId, string[]][]).flatMap(([target, list]) =>
    list.map((words) => ({ target, words }))
  ),
  ...ARREAR_COMBINATIONS.map((words): LabelDefinition => ({ target: "arrears", words })),
  ...IGNORED.map((words): LabelDefinition => ({ target: "ignore", words })),
];

const COMPILED = LABEL_DEFINITIONS.map((definition) => ({
  target: definition.target,
  pattern: new RegExp(`(?<![a-z])${definition.words.split(" ").join("[\\s._\\-/&'’]*")}(?![a-z])`, "gi"),
}));

export type LabelMatch = { target: LabelTarget; start: number; end: number };

/** All labels on a line, longest first where they overlap, returned in reading order. */
export function findLabels(line: string): LabelMatch[] {
  const found: LabelMatch[] = [];
  for (const { target, pattern } of COMPILED) {
    for (const match of line.matchAll(pattern)) {
      found.push({ target, start: match.index, end: match.index + match[0].length });
    }
  }
  found.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  const kept: LabelMatch[] = [];
  for (const candidate of found) {
    if (kept.every((k) => candidate.end <= k.start || candidate.start >= k.end)) kept.push(candidate);
  }
  return kept.sort((a, b) => a.start - b.start);
}

export function hasPayLabel(line: string): boolean {
  return findLabels(line).length > 0;
}
