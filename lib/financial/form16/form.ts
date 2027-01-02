/** String form state for the reconciliation tool, its parser and the illustrative examples. */

import { parseAmount } from "@/lib/financial/money";
import type { TaxRegime } from "@/types/salary";
import type { AgeBand, CertificateKind, ReconInput } from "./reconcile";

export const CERTIFICATE_FIELDS = {
  grossSalary: "Gross salary from this employer",
  previousSalary: "Salary from other employers on the certificate",
  exemptHra: "House rent allowance exemption",
  exemptLta: "Leave travel exemption",
  exemptOther: "Other exempt allowances",
  professionalTax: "Professional tax on certificate",
  standardDeduction: "Standard deduction on certificate",
  otherSalaryDeductions: "Gratuity, leave encashment and similar deductions",
  salaryIncome: "Income under Salaries",
  otherIncome: "Other income declared",
  housePropertyLoss: "House property loss declared",
  section123: "Provident fund, insurance and similar deduction",
  ownNps: "Own additional NPS deduction",
  employerNps: "Employer NPS deduction",
  health: "Health insurance deduction",
  otherChapterViii: "Other Chapter VIII deductions",
  taxableIncome: "Total taxable income",
  taxPayable: "Tax payable",
  relief: "Relief for arrears",
  declaredTds: "TDS from elsewhere on certificate",
  declaredTcs: "TCS on certificate",
  netTaxPayable: "Net tax payable",
  tdsDeducted: "TDS deducted by this employer",
} as const;

export const PAYSLIP_FIELDS = {
  gross: "Gross earnings on payslips",
  reimbursements: "Reimbursements inside that total",
  employeePf: "Employee PF on payslips",
  professionalTax: "Professional tax on payslips",
  employerNps: "Employer NPS on payslips",
  tds: "Income tax (TDS) on payslips",
} as const;

export const PREVIOUS_FIELDS = {
  gross: "Previous employer gross salary",
  exemptions: "Previous employer exempt allowances",
  otherSalaryDeductions: "Previous employer gratuity and leave deductions",
  professionalTax: "Previous employer professional tax",
  employeePf: "Previous employer employee PF",
  tds: "Previous employer TDS",
} as const;

type Strings<T> = { [K in keyof T]: string };

export type ReconForm = {
  kind: CertificateKind;
  regime: TaxRegime;
  age: AgeBand;
  hasPrevious: boolean;
  certificate: Strings<typeof CERTIFICATE_FIELDS>;
  payslips: Strings<typeof PAYSLIP_FIELDS>;
  previous: Strings<typeof PREVIOUS_FIELDS>;
};

function blank<T extends Record<string, string>>(fields: T): Strings<T> {
  return Object.fromEntries(Object.keys(fields).map((key) => [key, ""])) as Strings<T>;
}

export const EMPTY_FORM: ReconForm = {
  kind: "form130",
  regime: "new",
  age: "under60",
  hasPrevious: false,
  certificate: blank(CERTIFICATE_FIELDS),
  payslips: blank(PAYSLIP_FIELDS),
  previous: blank(PREVIOUS_FIELDS),
};

/** Fictional: joined in September; the new employer was not told about the earlier salary. */
export const EXAMPLE_JOB_CHANGE: ReconForm = {
  ...EMPTY_FORM,
  hasPrevious: true,
  certificate: {
    ...EMPTY_FORM.certificate,
    grossSalary: "1050000",
    standardDeduction: "75000",
    salaryIncome: "975000",
    taxableIncome: "975000",
    taxPayable: "0",
    netTaxPayable: "0",
    tdsDeducted: "0",
  },
  payslips: { ...EMPTY_FORM.payslips, gross: "1050000", employeePf: "50400", tds: "0" },
  previous: { ...EMPTY_FORM.previous, gross: "750000", employeePf: "36000", tds: "0" },
};

/** Fictional: one employer, old regime, with gaps between certificate and payslips. */
export const EXAMPLE_MISMATCH: ReconForm = {
  ...EMPTY_FORM,
  regime: "old",
  certificate: {
    ...EMPTY_FORM.certificate,
    grossSalary: "1500000",
    exemptHra: "180000",
    professionalTax: "0",
    standardDeduction: "50000",
    salaryIncome: "1270000",
    section123: "60000",
    health: "25000",
    taxableIncome: "1185000",
    taxPayable: "174720",
    netTaxPayable: "174720",
    tdsDeducted: "174720",
  },
  payslips: { ...EMPTY_FORM.payslips, gross: "1480000", employeePf: "96000", professionalTax: "2400", tds: "180000" },
};

export function hasAnyFigure(form: ReconForm): boolean {
  return [form.certificate, form.payslips, form.previous].some((group) => Object.values(group).some((v) => v.trim() !== ""));
}

export type ParsedRecon =
  | { ok: true; input: ReconInput; errors: Record<string, string> }
  | { ok: false; errors: Record<string, string> };

/** Error keys are "group.field", for example "certificate.grossSalary". */
export function parseReconForm(form: ReconForm): ParsedRecon {
  const errors: Record<string, string> = {};

  function read(group: string, labels: Record<string, string>, raw: Record<string, string>, key: string): number | null {
    if (raw[key].trim() === "") return null;
    const parsed = parseAmount(raw[key], { label: labels[key] });
    if (parsed.ok) return parsed.value;
    errors[`${group}.${key}`] = parsed.error;
    return null;
  }

  const c = (key: keyof typeof CERTIFICATE_FIELDS) => read("certificate", CERTIFICATE_FIELDS, form.certificate, key);
  const p = (key: keyof typeof PAYSLIP_FIELDS) => read("payslips", PAYSLIP_FIELDS, form.payslips, key);
  const q = (key: keyof typeof PREVIOUS_FIELDS) => read("previous", PREVIOUS_FIELDS, form.previous, key) ?? 0;

  const grossSalary = c("grossSalary");
  if (grossSalary === null || grossSalary <= 0) {
    errors["certificate.grossSalary"] ??= "Enter gross salary from the certificate (more than zero).";
  }

  const input: ReconInput = {
    kind: form.kind,
    regime: form.regime,
    age: form.age,
    certificate: {
      grossSalary: grossSalary ?? 0,
      previousSalary: c("previousSalary") ?? 0,
      exemptHra: c("exemptHra") ?? 0,
      exemptLta: c("exemptLta") ?? 0,
      exemptOther: c("exemptOther") ?? 0,
      professionalTax: c("professionalTax") ?? 0,
      standardDeduction: c("standardDeduction"),
      otherSalaryDeductions: c("otherSalaryDeductions") ?? 0,
      salaryIncome: c("salaryIncome"),
      otherIncome: c("otherIncome") ?? 0,
      housePropertyLoss: c("housePropertyLoss") ?? 0,
      section123: c("section123") ?? 0,
      ownNps: c("ownNps") ?? 0,
      employerNps: c("employerNps") ?? 0,
      health: c("health") ?? 0,
      otherChapterViii: c("otherChapterViii") ?? 0,
      taxableIncome: c("taxableIncome"),
      taxPayable: c("taxPayable"),
      relief: c("relief") ?? 0,
      declaredTds: c("declaredTds") ?? 0,
      declaredTcs: c("declaredTcs") ?? 0,
      netTaxPayable: c("netTaxPayable"),
      tdsDeducted: c("tdsDeducted"),
    },
    payslips: {
      gross: p("gross"),
      reimbursements: p("reimbursements") ?? 0,
      employeePf: p("employeePf"),
      professionalTax: p("professionalTax"),
      employerNps: p("employerNps"),
      tds: p("tds"),
    },
    previous: form.hasPrevious
      ? {
          gross: q("gross"),
          exemptions: q("exemptions"),
          otherSalaryDeductions: q("otherSalaryDeductions"),
          professionalTax: q("professionalTax"),
          employeePf: q("employeePf"),
          tds: q("tds"),
        }
      : null,
  };

  if (form.hasPrevious && input.previous && input.previous.gross <= 0) {
    errors["previous.gross"] ??= "Enter the previous employer gross salary, or untick the previous employer box.";
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, input, errors };
}
