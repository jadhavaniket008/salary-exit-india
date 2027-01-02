/**
 * String form state for the job-switch calculator and its conversion to engine
 * input. Pure; the illustrative example is fictional.
 */

import { MAX_AMOUNT, parseAmount } from "@/lib/financial/money";
import type { TaxRegime } from "@/types/salary";
import type {
  JobSwitchInput,
  Residency,
  SalaryFigureBasis,
  UnsupportedIncomeId,
} from "@/lib/financial/job-switch/engine";

export const MAX_PREVIOUS_EMPLOYERS = 5;

export type PreviousForm = {
  start: string;
  end: string;
  salary: string;
  basis: SalaryFigureBasis;
  exemptions: string;
  settlement: string;
  tds: string;
  declared: boolean;
};

export type CurrentForm = {
  start: string;
  /** "none" or a tax-year month index "0".."11". */
  lastPaid: string;
  salary: string;
  exemptions: string;
  bonus: string;
  tds: string;
  monthly: string;
  otherPay: string;
  monthlyTds: string;
};

export type JobSwitchForm = {
  regime: TaxRegime;
  residency: Residency;
  previous: PreviousForm[];
  current: CurrentForm;
  otherIncome: string;
  otherTds: string;
  otherDeclared: boolean;
  section123: string;
  professionalTax: string;
  homeLoanInterest: string;
  ownNps: string;
  otherDeductions: string;
  unsupported: UnsupportedIncomeId[];
};

export function emptyPrevious(start = "", end = ""): PreviousForm {
  return { start, end, salary: "", basis: "gross", exemptions: "", settlement: "", tds: "", declared: false };
}

export const EMPTY_FORM: JobSwitchForm = {
  regime: "new",
  residency: "under60",
  previous: [emptyPrevious("2026-04-01", "2026-08-31")],
  current: {
    start: "2026-09-01",
    lastPaid: "8",
    salary: "",
    exemptions: "",
    bonus: "",
    tds: "",
    monthly: "",
    otherPay: "",
    monthlyTds: "",
  },
  otherIncome: "",
  otherTds: "",
  otherDeclared: false,
  section123: "",
  professionalTax: "",
  homeLoanInterest: "",
  ownNps: "",
  otherDeductions: "",
  unsupported: [],
};

/** Illustrative: ₹1,00,000 a month for April–August, then ₹1,50,000 a month from September. */
export const EXAMPLE_FORM: JobSwitchForm = {
  ...EMPTY_FORM,
  previous: [{ ...emptyPrevious("2026-04-01", "2026-08-31"), salary: "500000", tds: "0" }],
  current: { ...EMPTY_FORM.current, salary: "600000", tds: "0", monthly: "150000" },
};

/** True once any pay figure is entered, so an untouched form shows a prompt instead of zeros. */
export function hasPayEntered(form: JobSwitchForm): boolean {
  return [
    ...form.previous.flatMap((p) => [p.salary, p.settlement]),
    form.current.salary,
    form.current.monthly,
    form.current.bonus,
    form.current.otherPay,
  ].some((v) => v.trim() !== "");
}

export type ParsedForm =
  | { ok: true; input: JobSwitchInput }
  | { ok: false; errors: Record<string, string> };

export function parseJobSwitchForm(form: JobSwitchForm): ParsedForm {
  const errors: Record<string, string> = {};
  const amount = (field: string, raw: string, label: string): number => {
    const parsed = parseAmount(raw, { label, fallback: 0, max: MAX_AMOUNT });
    if (parsed.ok) return parsed.value;
    errors[field] = parsed.error;
    return 0;
  };

  const previous = form.previous.map((p, i) => ({
    start: p.start,
    end: p.end,
    salaryPaid: amount(`prev-${i}-salary`, p.salary, "Salary"),
    salaryBasis: p.basis,
    exemptions: amount(`prev-${i}-exemptions`, p.exemptions, "Exemptions"),
    settlement: amount(`prev-${i}-settlement`, p.settlement, "Settlement amount"),
    tds: amount(`prev-${i}-tds`, p.tds, "TDS"),
    declared: p.declared,
  }));

  const c = form.current;
  const current = {
    start: c.start,
    lastPaidMonth: c.lastPaid === "none" ? null : Number(c.lastPaid),
    salaryPaid: amount("cur-salary", c.salary, "Salary paid"),
    exemptions: amount("cur-exemptions", c.exemptions, "Exemptions"),
    joiningBonus: amount("cur-bonus", c.bonus, "Joining bonus"),
    tdsSoFar: amount("cur-tds", c.tds, "TDS so far"),
    monthlySalary: amount("cur-monthly", c.monthly, "Monthly salary"),
    otherExpectedPay: amount("cur-other-pay", c.otherPay, "Other expected pay"),
    monthlyTds: c.monthlyTds.trim() === "" ? null : amount("cur-monthly-tds", c.monthlyTds, "Monthly TDS"),
  };

  const input: JobSwitchInput = {
    regime: form.regime,
    residency: form.residency,
    previous,
    current,
    otherIncome: amount("otherIncome", form.otherIncome, "Other income"),
    otherTds: amount("otherTds", form.otherTds, "TDS on other income"),
    otherDeclared: form.otherDeclared,
    deductions: {
      section123: amount("section123", form.section123, "Section 123 amount"),
      professionalTax: amount("professionalTax", form.professionalTax, "Professional tax"),
      homeLoanInterest: amount("homeLoanInterest", form.homeLoanInterest, "Home loan interest"),
      ownNps: amount("ownNps", form.ownNps, "Own NPS contribution"),
      other: amount("otherDeductions", form.otherDeductions, "Other deductions"),
    },
    unsupportedIncome: form.unsupported,
  };

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, input };
}
