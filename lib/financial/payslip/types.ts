/** Field model shared by the payslip parser, analyser and form. */

export type PayslipFieldId =
  | "basic"
  | "hra"
  | "da"
  | "specialAllowance"
  | "otherAllowances"
  | "reimbursements"
  | "bonus"
  | "arrears"
  | "lossOfPay"
  | "employeePf"
  | "employerPf"
  | "professionalTax"
  | "incomeTax"
  | "otherDeductions"
  | "grossPay"
  | "netPay"
  | "bankCredit";

/** Monthly amounts in rupees. An absent key means "not entered". */
export type PayslipValues = Partial<Record<PayslipFieldId, number>>;

/** "low" values must be confirmed or corrected one by one before any calculation. */
export type ConfidenceLevel = "high" | "medium" | "low";
export type FieldConfidence = { level: ConfidenceLevel; reasons: string[] };
export type ExtractionSource = "text" | "pdf" | "ocr";

export type PayslipFieldGroup = "earning" | "deduction" | "information" | "printed";
/** Recurring is assumed to repeat every month; one-time is not annualised. */
export type PayslipRecurrence = "recurring" | "one-time" | "reimbursement" | "not-applicable";

export type PayslipFieldDefinition = {
  id: PayslipFieldId;
  label: string;
  group: PayslipFieldGroup;
  recurrence: PayslipRecurrence;
  explanation: string;
};

export const PAYSLIP_FIELDS: readonly PayslipFieldDefinition[] = [
  {
    id: "basic",
    label: "Basic",
    group: "earning",
    recurrence: "recurring",
    explanation:
      "Core fixed pay. PF, gratuity and HRA exemption are usually worked out from it. It is taxable.",
  },
  {
    id: "hra",
    label: "House rent allowance (HRA)",
    group: "earning",
    recurrence: "recurring",
    explanation:
      "Allowance towards rent. Part of it can be exempt under the old tax regime if you pay rent and meet the conditions; it is fully taxable under the new regime.",
  },
  {
    id: "da",
    label: "Dearness allowance (DA)",
    group: "earning",
    recurrence: "recurring",
    explanation:
      "Cost-of-living allowance. It is added to Basic for PF. Many private employers do not pay it.",
  },
  {
    id: "specialAllowance",
    label: "Special allowance",
    group: "earning",
    recurrence: "recurring",
    explanation: "The balancing part of fixed pay. It is normally fully taxable.",
  },
  {
    id: "otherAllowances",
    label: "Other allowances",
    group: "earning",
    recurrence: "recurring",
    explanation:
      "Conveyance, medical, leave travel and similar allowances. Tax treatment depends on the allowance, your regime and any proof you submit.",
  },
  {
    id: "reimbursements",
    label: "Reimbursements",
    group: "earning",
    recurrence: "reimbursement",
    explanation:
      "Repayment of expenses you claimed. It is not counted as recurring salary here. Whether it is taxable depends on the type and the bills submitted.",
  },
  {
    id: "bonus",
    label: "Bonus or incentive",
    group: "earning",
    recurrence: "one-time",
    explanation: "Performance, joining, retention or festival payments. Taxable, and often not repeated every month.",
  },
  {
    id: "arrears",
    label: "Arrears",
    group: "earning",
    recurrence: "one-time",
    explanation:
      "Pay for an earlier period, for example a backdated increment. It can raise tax and PF in the month it is paid.",
  },
  {
    id: "lossOfPay",
    label: "Loss of pay",
    group: "deduction",
    recurrence: "one-time",
    explanation:
      "Pay reduced for unpaid days. Some payslips deduct it as a line; others show already-reduced earnings.",
  },
  {
    id: "employeePf",
    label: "Employee PF",
    group: "deduction",
    recurrence: "recurring",
    explanation: "Your provident fund contribution. It is deducted from pay and credited to your EPF account.",
  },
  {
    id: "employerPf",
    label: "Employer PF",
    group: "information",
    recurrence: "not-applicable",
    explanation:
      "The employer’s contribution. It is usually part of CTC but not of your monthly gross, so it is normally not deducted from take-home.",
  },
  {
    id: "professionalTax",
    label: "Professional tax",
    group: "deduction",
    recurrence: "recurring",
    explanation:
      "A state-level tax on employment. Rates differ by state, some states have none, and it cannot exceed ₹2,500 a year.",
  },
  {
    id: "incomeTax",
    label: "Income tax (TDS)",
    group: "deduction",
    recurrence: "recurring",
    explanation:
      "Tax your employer deducts in advance from salary, based on your projected annual income and regime. It can change from month to month.",
  },
  {
    id: "otherDeductions",
    label: "Other deductions",
    group: "deduction",
    recurrence: "recurring",
    explanation:
      "Voluntary PF, insurance premium, loan or advance recovery, meal or transport charges, welfare fund and similar items.",
  },
  {
    id: "grossPay",
    label: "Gross pay (as printed)",
    group: "printed",
    recurrence: "not-applicable",
    explanation: "The total earnings figure printed on the payslip.",
  },
  {
    id: "netPay",
    label: "Net pay (as printed)",
    group: "printed",
    recurrence: "not-applicable",
    explanation: "The amount the payslip says is payable to you.",
  },
  {
    id: "bankCredit",
    label: "Actual bank credit",
    group: "printed",
    recurrence: "not-applicable",
    explanation: "What actually reached your bank account.",
  },
];

export const PAYSLIP_FIELD_IDS: readonly PayslipFieldId[] = PAYSLIP_FIELDS.map((f) => f.id);

export function getPayslipField(id: PayslipFieldId): PayslipFieldDefinition {
  const field = PAYSLIP_FIELDS.find((f) => f.id === id);
  if (!field) throw new Error(`Unknown payslip field: ${id}`);
  return field;
}
