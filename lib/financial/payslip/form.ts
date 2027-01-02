/** String form state ↔ numeric payslip values, plus illustrative examples. */

import { parseAmount } from "@/lib/financial/money";
import { PAYSLIP_FIELDS, type PayslipFieldId, type PayslipValues } from "./types";

export type PayslipForm = Record<PayslipFieldId, string>;

export function toPayslipForm(values: PayslipValues = {}): PayslipForm {
  return Object.fromEntries(
    PAYSLIP_FIELDS.map((f) => [f.id, values[f.id] === undefined ? "" : String(values[f.id])])
  ) as PayslipForm;
}

export function readPayslipForm(form: PayslipForm): {
  values: PayslipValues;
  errors: Partial<Record<PayslipFieldId, string>>;
} {
  const values: PayslipValues = {};
  const errors: Partial<Record<PayslipFieldId, string>> = {};
  for (const field of PAYSLIP_FIELDS) {
    const raw = form[field.id];
    if (raw.trim() === "") continue;
    const parsed = parseAmount(raw, { label: field.label });
    if (parsed.ok) values[field.id] = parsed.value;
    else errors[field.id] = parsed.error;
  }
  return { values, errors };
}

/** Illustrative figures only — not from any real payslip. */
export const EXAMPLE_PREVIOUS_PAYSLIP: PayslipValues = {
  basic: 60_000,
  hra: 24_000,
  specialAllowance: 36_000,
  employeePf: 3_000,
  employerPf: 3_000,
  professionalTax: 200,
  incomeTax: 7_345,
  grossPay: 120_000,
  netPay: 109_455,
  bankCredit: 109_455,
};

export const EXAMPLE_CURRENT_PAYSLIP: PayslipValues = {
  ...EXAMPLE_PREVIOUS_PAYSLIP,
  arrears: 5_000,
  incomeTax: 8_100,
  grossPay: 125_000,
  netPay: 113_700,
  bankCredit: 113_700,
};
