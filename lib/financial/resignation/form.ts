import { parseAmount } from "@/lib/financial/money";
import { HORIZON_MONTHS, type ResignationInput } from "./engine";

const AMOUNT_LABELS = {
  liquidSavings: "Liquid savings",
  restrictedSavings: "Restricted savings",
  emergencyReserve: "Emergency reserve",
  confirmedReceivables: "Confirmed receivables",
  expectedFinalSettlement: "Expected final settlement",
  outstandingSalary: "Outstanding salary",
  leaveEncashment: "Leave encashment",
  gratuity: "Gratuity",
  noticeBuyout: "Notice period buyout",
  retentionRepayment: "Retention bonus repayment",
  joiningBonusClawback: "Joining bonus clawback",
  oneTimeExpenses: "One-time expenses",
  rent: "Rent",
  emi: "EMI",
  childcare: "Childcare",
  insurance: "Insurance",
  household: "Household expenses",
  medical: "Medical expenses",
  otherMonthly: "Other monthly expenses",
  breakIncome: "Income during the break",
  newJobTakeHome: "New monthly take-home",
} as const;

type AmountField = keyof typeof AMOUNT_LABELS;

export type ResignationField =
  | AmountField
  | "settlementMonth"
  | "breakIncomeStartMonth"
  | "newJobStartMonth"
  | "breakMonths"
  | "stressDelayMonths"
  | "stressExpenseIncreasePercent";

/** Raw form strings. Month fields hold the 1-based month number; "" means not set. */
export type ResignationForm = Record<ResignationField, string>;

export type FormErrors = Partial<Record<ResignationField, string>>;

export const EMPTY_FORM: ResignationForm = {
  liquidSavings: "",
  restrictedSavings: "",
  emergencyReserve: "",
  confirmedReceivables: "",
  expectedFinalSettlement: "",
  outstandingSalary: "",
  leaveEncashment: "",
  gratuity: "",
  noticeBuyout: "",
  retentionRepayment: "",
  joiningBonusClawback: "",
  oneTimeExpenses: "",
  rent: "",
  emi: "",
  childcare: "",
  insurance: "",
  household: "",
  medical: "",
  otherMonthly: "",
  breakIncome: "",
  newJobTakeHome: "",
  settlementMonth: "3",
  breakIncomeStartMonth: "1",
  newJobStartMonth: "",
  breakMonths: "6",
  stressDelayMonths: "2",
  stressExpenseIncreasePercent: "10",
};

/** Fictional figures used by “Load example” and the worked example on the page. */
export const EXAMPLE_FORM: ResignationForm = {
  ...EMPTY_FORM,
  liquidSavings: "600000",
  restrictedSavings: "450000",
  emergencyReserve: "100000",
  expectedFinalSettlement: "90000",
  outstandingSalary: "60000",
  leaveEncashment: "40000",
  oneTimeExpenses: "30000",
  rent: "25000",
  emi: "10000",
  insurance: "3000",
  household: "15000",
  otherMonthly: "5000",
  breakIncome: "20000",
  breakIncomeStartMonth: "4",
  breakMonths: "9",
};

const EXPENSE_FIELDS: readonly ResignationField[] = [
  "rent",
  "emi",
  "childcare",
  "insurance",
  "household",
  "medical",
  "otherMonthly",
];

/** Results are shown once savings and at least one monthly expense (zero is allowed) are entered. */
export function hasMinimumInputs(form: ResignationForm): boolean {
  return form.liquidSavings.trim() !== "" && EXPENSE_FIELDS.some((field) => form[field].trim() !== "");
}

export type ParsedForm = { ok: true; input: ResignationInput } | { ok: false; errors: FormErrors };

export function parseResignationForm(form: ResignationForm): ParsedForm {
  const errors: FormErrors = {};

  const amounts = {} as Record<AmountField, number>;
  for (const field of Object.keys(AMOUNT_LABELS) as AmountField[]) {
    const parsed = parseAmount(form[field], { label: AMOUNT_LABELS[field], fallback: 0 });
    if (parsed.ok) amounts[field] = parsed.value;
    else errors[field] = parsed.error;
  }

  const whole = (field: ResignationField, label: string, fallback: number, min: number, max: number): number => {
    const parsed = parseAmount(form[field], { label, fallback, min, max });
    if (!parsed.ok) {
      errors[field] = parsed.error;
      return fallback;
    }
    if (!Number.isInteger(parsed.value)) {
      errors[field] = `${label} must be a whole number.`;
      return fallback;
    }
    return parsed.value;
  };

  const settlementMonth = whole("settlementMonth", "Settlement month", 3, 1, HORIZON_MONTHS);
  const breakIncomeStartMonth = whole("breakIncomeStartMonth", "Income start month", 1, 1, HORIZON_MONTHS);
  const breakMonths = whole("breakMonths", "Career-break months", 6, 1, HORIZON_MONTHS);
  const stressDelayMonths = whole("stressDelayMonths", "Settlement delay months", 0, 0, HORIZON_MONTHS);

  const increase = parseAmount(form.stressExpenseIncreasePercent, {
    label: "Expense increase",
    fallback: 0,
    max: 500,
  });
  if (!increase.ok) errors.stressExpenseIncreasePercent = increase.error;

  const newJobStartMonth =
    form.newJobStartMonth.trim() === "" ? null : whole("newJobStartMonth", "New job month", 1, 1, HORIZON_MONTHS);
  const takeHomeGiven = form.newJobTakeHome.trim() !== "";
  if (newJobStartMonth !== null && !takeHomeGiven) {
    errors.newJobTakeHome = "Enter the new monthly take-home, or remove the new job month.";
  }
  if (newJobStartMonth === null && takeHomeGiven && amounts.newJobTakeHome > 0) {
    errors.newJobStartMonth = "Choose the month the new job starts, or clear the take-home.";
  }

  if (Object.keys(errors).length > 0 || !increase.ok) return { ok: false, errors };

  return {
    ok: true,
    input: {
      ...amounts,
      settlementMonth,
      breakIncomeStartMonth,
      newJobStartMonth,
      breakMonths,
      stressDelayMonths,
      stressExpenseIncreasePercent: increase.value,
    },
  };
}
