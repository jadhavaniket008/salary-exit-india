/**
 * String form state → engine input, with field-level errors. Pure.
 */

import { parseAmount, type ParseOptions } from "@/lib/financial/money";
import type { TaxRegime } from "@/types/salary";
import {
  EXPENSE_KEYS,
  NO_ONE_TIME_COSTS,
  type ExpenseKey,
  type Expenses,
  type OneTimeCosts,
  type PayBasis,
  type ReverseInput,
  type SideInput,
} from "./simulator";

/** City names are labels only. No costs or pay data are attached to them. */
export const CITY_OPTIONS = [
  { value: "", label: "Not chosen" },
  { value: "mumbai", label: "Mumbai" },
  { value: "navi-mumbai", label: "Navi Mumbai" },
  { value: "pune", label: "Pune" },
  { value: "bengaluru", label: "Bengaluru" },
  { value: "hyderabad", label: "Hyderabad" },
  { value: "chennai", label: "Chennai" },
  { value: "delhi", label: "Delhi" },
  { value: "gurugram", label: "Gurugram" },
  { value: "noida", label: "Noida" },
  { value: "kolkata", label: "Kolkata" },
  { value: "ahmedabad", label: "Ahmedabad" },
  { value: "custom", label: "Other (type a name)" },
] as const;

export type CityId = (typeof CITY_OPTIONS)[number]["value"];

export type WorkArrangement = "remote" | "hybrid" | "office" | "custom";

export const WORK_OPTIONS: readonly { value: WorkArrangement; label: string }[] = [
  { value: "remote", label: "Remote (0 office days)" },
  { value: "hybrid", label: "Hybrid (3 days a week)" },
  { value: "office", label: "Office (5 days a week)" },
  { value: "custom", label: "Custom days a week" },
];

export type SideForm = {
  city: CityId;
  customName: string;
  basis: PayBasis;
  amount: string;
  variableTarget: string;
  payoutPercent: string;
  /** Reverse mode only: share of the destination CTC that is variable. */
  variableShare: string;
  regime: TaxRegime;
  professionalTax: string;
  takeHomeOverride: string;
  raisePercent: string;
  work: WorkArrangement;
  officeDays: string;
  commutePerDay: string;
  expenses: Record<ExpenseKey, string>;
};

export type CostsForm = Record<keyof OneTimeCosts, string>;

export const COST_KEYS = Object.keys(NO_ONE_TIME_COSTS) as (keyof OneTimeCosts)[];

export const EMPTY_EXPENSES = Object.fromEntries(EXPENSE_KEYS.map((k) => [k, ""])) as Record<ExpenseKey, string>;

export const EMPTY_SIDE: SideForm = {
  city: "",
  customName: "",
  basis: "ctc",
  amount: "",
  variableTarget: "",
  payoutPercent: "100",
  variableShare: "",
  regime: "new",
  professionalTax: "",
  takeHomeOverride: "",
  raisePercent: "",
  work: "hybrid",
  officeDays: "",
  commutePerDay: "",
  expenses: EMPTY_EXPENSES,
};

export const EMPTY_COSTS = Object.fromEntries(COST_KEYS.map((k) => [k, ""])) as CostsForm;

export const EXPENSE_LABELS: Record<ExpenseKey, string> = {
  rent: "Rent",
  groceries: "Groceries",
  utilities: "Utilities and phone",
  transport: "Other transport (not office commute)",
  maintenance: "Society maintenance",
  officeMeals: "Office meals",
  childcare: "Childcare",
  education: "Education",
  insurance: "Insurance you pay yourself",
  domesticHelp: "Domestic help",
  emi: "Loan EMIs",
  familyCommitments: "Family commitments",
  other: "Other spending",
};

export const PRIMARY_EXPENSES: readonly ExpenseKey[] = ["rent", "groceries", "utilities", "transport"];

export const COST_LABELS: Record<keyof OneTimeCosts, string> = {
  brokerage: "Brokerage",
  moving: "Moving and travel",
  temporaryAccommodation: "Temporary accommodation",
  setup: "Home setup",
  refundableDeposit: "Refundable rent deposit",
  joiningBonus: "Joining bonus (before tax)",
  employerReimbursement: "Employer relocation reimbursement",
};

export function cityLabel(form: Pick<SideForm, "city" | "customName">, fallback: string): string {
  if (form.city === "custom") return form.customName.trim() || fallback;
  if (form.city === "") return fallback;
  return CITY_OPTIONS.find((c) => c.value === form.city)?.label ?? fallback;
}

export type FieldErrors = Record<string, string>;

function reader(errors: FieldErrors) {
  return (key: string, raw: string, options: ParseOptions): number => {
    const parsed = parseAmount(raw, options);
    if (parsed.ok) return parsed.value;
    errors[key] = parsed.error;
    return 0;
  };
}

type Living = {
  expenses: Expenses;
  officeDaysPerWeek: number;
  commuteCostPerOfficeDay: number;
  professionalTax?: number;
};

function parseLiving(form: SideForm, errors: FieldErrors): Living {
  const read = reader(errors);
  const expenses: Expenses = {};
  for (const key of EXPENSE_KEYS) {
    expenses[key] = read(key, form.expenses[key], { label: EXPENSE_LABELS[key], fallback: 0 });
  }
  const officeDaysPerWeek =
    form.work === "remote"
      ? 0
      : form.work === "hybrid"
        ? 3
        : form.work === "office"
          ? 5
          : read("officeDays", form.officeDays, { label: "Office days per week", fallback: 0, max: 7 });
  const commuteCostPerOfficeDay =
    officeDaysPerWeek === 0
      ? 0
      : read("commutePerDay", form.commutePerDay, { label: "Commute cost per office day", fallback: 0 });
  const professionalTax =
    form.professionalTax.trim() === ""
      ? undefined
      : read("professionalTax", form.professionalTax, { label: "Professional tax" });
  return { expenses, officeDaysPerWeek, commuteCostPerOfficeDay, professionalTax };
}

export type ParsedSide = {
  /** Null while the pay figure is blank or any field is invalid. */
  input: SideInput | null;
  errors: FieldErrors;
};

export function parseSide(form: SideForm): ParsedSide {
  const errors: FieldErrors = {};
  const read = reader(errors);
  const amountLabel = form.basis === "ctc" ? "Annual CTC" : "Annual fixed gross";
  const blank = form.amount.trim() === "";
  const annualAmount = blank ? 0 : read("amount", form.amount, { label: amountLabel });
  const variableTarget = read("variableTarget", form.variableTarget, { label: "Variable target", fallback: 0 });
  if (!blank && !errors.amount && form.basis === "ctc" && variableTarget > annualAmount) {
    errors.variableTarget = "Variable target cannot be more than the CTC it is part of.";
  }
  const payoutPercent = read("payoutPercent", form.payoutPercent, { label: "Expected payout", fallback: 100, max: 200 });
  const annualRaisePercent = read("raisePercent", form.raisePercent, {
    label: "Annual raise",
    fallback: 0,
    min: -50,
    max: 100,
  });
  const monthlyTakeHomeOverride =
    form.takeHomeOverride.trim() === ""
      ? undefined
      : read("takeHomeOverride", form.takeHomeOverride, { label: "Actual monthly take-home" });
  const living = parseLiving(form, errors);

  if (blank || Object.keys(errors).length > 0) return { input: null, errors };
  return {
    errors,
    input: {
      pay: {
        basis: form.basis,
        annualAmount,
        variableTarget,
        payoutPercent,
        regime: form.regime,
        professionalTax: living.professionalTax,
        monthlyTakeHomeOverride,
        annualRaisePercent,
      },
      expenses: living.expenses,
      officeDaysPerWeek: living.officeDaysPerWeek,
      commuteCostPerOfficeDay: living.commuteCostPerOfficeDay,
    },
  };
}

/** Destination without an offer: costs, regime and variable share only. */
export function parseDestination(form: SideForm): {
  input: ReverseInput["destination"] | null;
  errors: FieldErrors;
} {
  const errors: FieldErrors = {};
  const living = parseLiving(form, errors);
  const variableSharePercent = reader(errors)("variableShare", form.variableShare, {
    label: "Variable share of CTC",
    fallback: 0,
    max: 90,
  });
  if (Object.keys(errors).length > 0) return { input: null, errors };
  return { errors, input: { ...living, regime: form.regime, variableSharePercent } };
}

export function parseCosts(form: CostsForm): { costs: OneTimeCosts | null; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const read = reader(errors);
  const costs: OneTimeCosts = { ...NO_ONE_TIME_COSTS };
  for (const key of COST_KEYS) {
    costs[key] = read(key, form[key], { label: COST_LABELS[key], fallback: 0 });
  }
  return { costs: Object.keys(errors).length > 0 ? null : costs, errors };
}
