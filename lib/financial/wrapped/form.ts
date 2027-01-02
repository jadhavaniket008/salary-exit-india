/**
 * Raw form state for Salary Wrapped: parsing, "fill all months", the
 * illustrative example and the opt-in saved copy. Pure — the component does the
 * actual storage reads and writes.
 */

import { MAX_AMOUNT, parseAmount } from "@/lib/financial/money";
import { emptyPayEntry, PAY_FIELDS, type PayEntry, type PayField, type WrappedInput, type WrappedMode } from "./engine";
import { MONTH_NAMES } from "./years";

export type PayForm = Record<PayField, string>;

export const EXTRA_FIELDS = [
  "monthlyExpenses",
  "annualSavings",
  "liquidSavings",
  "previousGross",
  "previousTakeHome",
  "hoursPerWeek",
  "weeksWorked",
] as const;

export type ExtraField = (typeof EXTRA_FIELDS)[number];

export type WrappedForm = { mode: WrappedMode; months: PayForm[]; annual: PayForm } & Record<ExtraField, string>;

export const PAY_LABELS: Record<PayField, string> = {
  gross: "Gross salary (without bonus)",
  takeHome: "Take-home (without bonus)",
  bonusGross: "Bonus before tax",
  bonusNet: "Bonus credited after tax",
  tds: "Income tax deducted (TDS)",
  employeePf: "Employee PF",
  employerPf: "Employer PF (optional)",
  professionalTax: "Professional tax",
};

/** Fields copied by "fill all months". Bonuses are paid in particular months, so they are excluded. */
export const REGULAR_FIELDS: readonly PayField[] = [
  "gross",
  "takeHome",
  "tds",
  "employeePf",
  "employerPf",
  "professionalTax",
];

export const EXTRA_LABELS: Record<ExtraField, string> = {
  monthlyExpenses: "Average monthly expenses",
  annualSavings: "Savings during the year (optional override)",
  liquidSavings: "Liquid savings available today",
  previousGross: "Previous year gross, including bonus",
  previousTakeHome: "Previous year take-home, including bonus",
  hoursPerWeek: "Paid working hours per week",
  weeksWorked: "Weeks worked in the year",
};

const EXTRA_MAX: Partial<Record<ExtraField, number>> = { hoursPerWeek: 168, weeksWorked: 53 };

export function emptyPayForm(): PayForm {
  return {
    gross: "",
    takeHome: "",
    bonusGross: "",
    bonusNet: "",
    tds: "",
    employeePf: "",
    employerPf: "",
    professionalTax: "",
  };
}

export function emptyForm(): WrappedForm {
  return {
    mode: "monthly",
    months: MONTH_NAMES.map(() => emptyPayForm()),
    annual: emptyPayForm(),
    monthlyExpenses: "",
    annualSavings: "",
    liquidSavings: "",
    previousGross: "",
    previousTakeHome: "",
    hoursPerWeek: "",
    weeksWorked: "",
  };
}

/** Errors are keyed "m<index>.<field>", "annual.<field>", "fill.<field>" or the extra field name. */
export type FormErrors = Record<string, string>;

export function parseField(
  raw: string,
  key: string,
  label: string,
  errors: FormErrors,
  max = MAX_AMOUNT,
): number | null {
  if (raw.trim() === "") return null;
  const parsed = parseAmount(raw, { label, max });
  if (parsed.ok) return parsed.value;
  errors[key] = parsed.error;
  return null;
}

function parsePay(form: PayForm, prefix: string, name: string, errors: FormErrors): PayEntry {
  const entry = emptyPayEntry();
  for (const field of PAY_FIELDS) {
    entry[field] = parseField(form[field], `${prefix}.${field}`, `${name}${PAY_LABELS[field]}`, errors);
  }
  return entry;
}

/** Only the pay figures of the active mode are read, so the other mode never blocks a result. */
export function parseWrappedForm(form: WrappedForm): { input: WrappedInput; errors: FormErrors } {
  const errors: FormErrors = {};
  const monthly = form.mode === "monthly";
  const months = form.months.map((m, i) =>
    monthly ? parsePay(m, `m${i}`, `${MONTH_NAMES[i]}: `, errors) : emptyPayEntry(),
  );
  const annual = monthly ? emptyPayEntry() : parsePay(form.annual, "annual", "Annual: ", errors);
  const extra = (field: ExtraField) =>
    parseField(form[field], field, EXTRA_LABELS[field], errors, EXTRA_MAX[field] ?? MAX_AMOUNT);
  return {
    input: {
      mode: form.mode,
      months,
      annual,
      monthlyExpenses: extra("monthlyExpenses"),
      annualSavings: extra("annualSavings"),
      liquidSavings: extra("liquidSavings"),
      previousGross: extra("previousGross"),
      previousTakeHome: extra("previousTakeHome"),
      hoursPerWeek: extra("hoursPerWeek"),
      weeksWorked: extra("weeksWorked"),
    },
    errors,
  };
}

/** A story needs at least one pay figure. */
export function hasPay(input: WrappedInput): boolean {
  const rows = input.mode === "annual" ? [input.annual] : input.months;
  return rows.some((r) => r.gross !== null || r.takeHome !== null);
}

/** Copy the non-blank regular figures to every month; other figures are left as they are. */
export function fillMonths(months: PayForm[], template: PayForm): PayForm[] {
  return months.map((month) => {
    const next = { ...month };
    for (const field of REGULAR_FIELDS) {
      if (template[field].trim() !== "") next[field] = template[field];
    }
    return next;
  });
}

/**
 * Fictional example. January–March: gross 1,00,000; April–December: 1,10,000.
 * A bonus of 50,000 (40,000 after tax) is paid in March.
 */
export function exampleForm(): WrappedForm {
  const before: PayForm = {
    ...emptyPayForm(),
    gross: "100000",
    takeHome: "88800",
    tds: "5000",
    employeePf: "6000",
    employerPf: "6000",
    professionalTax: "200",
  };
  const after: PayForm = { ...before, gross: "110000", takeHome: "97000", tds: "6200", employeePf: "6600", employerPf: "6600" };
  const months = MONTH_NAMES.map((_, i) => ({ ...(i < 3 ? before : after) }));
  months[2] = { ...months[2], bonusGross: "50000", bonusNet: "40000", tds: "15000" };
  return {
    ...emptyForm(),
    months,
    monthlyExpenses: "55000",
    liquidSavings: "330000",
    previousGross: "1200000",
    previousTakeHome: "1072000",
    hoursPerWeek: "45",
    weeksWorked: "48",
  };
}

export function isExample(form: WrappedForm): boolean {
  return JSON.stringify(form) === JSON.stringify(exampleForm());
}

export function storageKey(year: number): string {
  return `salaryexit:wrapped:${year}`;
}

export function serializeForm(form: WrappedForm): string {
  return JSON.stringify({ version: 1, form });
}

const isText = (v: unknown): v is string => typeof v === "string" && v.length <= 32;

function readPayForm(value: unknown): PayForm | null {
  if (typeof value !== "object" || value === null) return null;
  const source = value as Record<string, unknown>;
  const form = emptyPayForm();
  for (const field of PAY_FIELDS) {
    const v = source[field];
    if (!isText(v)) return null;
    form[field] = v;
  }
  return form;
}

/** Null for anything that is not a complete saved copy. */
export function parseSavedForm(raw: string | null): WrappedForm | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as { version?: unknown; form?: Record<string, unknown> };
    const source = data?.form;
    if (data?.version !== 1 || !source) return null;
    if (source.mode !== "monthly" && source.mode !== "annual") return null;
    if (!Array.isArray(source.months) || source.months.length !== 12) return null;
    const months = source.months.map(readPayForm);
    const annual = readPayForm(source.annual);
    if (!annual || months.some((m) => m === null)) return null;
    const form: WrappedForm = { ...emptyForm(), mode: source.mode, months: months as PayForm[], annual };
    for (const field of EXTRA_FIELDS) {
      const v = source[field];
      if (!isText(v)) return null;
      form[field] = v;
    }
    return form;
  } catch {
    return null;
  }
}
