/** String form state for the advanced hike modes and its conversion to engine input. */

import { parseAmount, MAX_AMOUNT } from "@/lib/financial/money";
import type { HikeAssumptions, HikeExtras, HikeSide, AmountBasis } from "@/lib/financial/hike/analysis";
import type { PfMode } from "@/lib/financial/salary/package";
import type { TaxRegime } from "@/types/salary";

export const EMPTY_FORM = {
  currentAmount: "",
  revisedAmount: "",
  currentVariable: "",
  revisedVariable: "",
  payout: "100",
  currentFixed: "",
  revisedFixed: "",
  currentBasic: "",
  revisedBasic: "",
  currentTakeHome: "",
  revisedTakeHome: "",
  currentWorkExpenses: "",
  revisedWorkExpenses: "",
  rentChange: "",
  travelChange: "",
  otherChange: "",
  inflation: "5",
  joiningBonus: "",
  retentionBonus: "",
  relocationCost: "",
  noticeBuyout: "",
  professionalTax: "2500",
  oldDeductions: "",
  effectiveMonth: "4",
  // Appraisal vs switch: the second (job switch) offer.
  switchAmount: "",
  switchVariable: "",
  switchRentChange: "",
  switchTravelChange: "",
  switchJoiningBonus: "",
  switchRelocationCost: "",
  switchNoticeBuyout: "",
  // Required hike mode.
  extraSavings: "",
  extraExpenses: "",
};

export type HikeForm = typeof EMPTY_FORM;
export type HikeFormKey = keyof HikeForm;

export type Choices = { basis: AmountBasis; regime: TaxRegime; pfMode: PfMode };

export const DEFAULT_CHOICES: Choices = { basis: "ctc", regime: "new", pfMode: "statutory-ceiling" };

export type Errors = Partial<Record<HikeFormKey, string>>;

export function readForm(form: HikeForm, choices: Choices) {
  const errors: Errors = {};

  const num = (key: HikeFormKey, label: string, opts: { signed?: boolean; max?: number; fallback?: number } = {}) => {
    const parsed = parseAmount(form[key], {
      label,
      fallback: opts.fallback ?? 0,
      min: opts.signed ? -MAX_AMOUNT : 0,
      max: opts.max,
    });
    if (!parsed.ok) {
      errors[key] = parsed.error;
      return opts.fallback ?? 0;
    }
    return parsed.value;
  };
  const optional = (key: HikeFormKey, label: string) => (form[key].trim() === "" ? undefined : num(key, label));

  const assumptions: HikeAssumptions = {
    basis: choices.basis,
    regime: choices.regime,
    pfMode: choices.pfMode,
    professionalTax: num("professionalTax", "Professional tax", { max: 100_000 }),
    otherOldRegimeDeductions: num("oldDeductions", "Old-regime deductions"),
    expectedPayoutPercent: num("payout", "Expected variable payout", { max: 300 }),
    inflationPercent: num("inflation", "Inflation", { max: 100 }),
  };

  const current: HikeSide = {
    annualAmount: num("currentAmount", "Current annual amount"),
    variableTarget: num("currentVariable", "Current variable pay"),
    fixedGross: optional("currentFixed", "Current fixed salary"),
    basic: optional("currentBasic", "Current Basic"),
    monthlyTakeHomeOverride: optional("currentTakeHome", "Current monthly take-home"),
    monthlyWorkExpenses: num("currentWorkExpenses", "Current work expenses"),
  };
  const revised: HikeSide = {
    annualAmount: num("revisedAmount", "Revised annual amount"),
    variableTarget: num("revisedVariable", "Revised variable pay"),
    fixedGross: optional("revisedFixed", "Revised fixed salary"),
    basic: optional("revisedBasic", "Revised Basic"),
    monthlyTakeHomeOverride: optional("revisedTakeHome", "Revised monthly take-home"),
    monthlyWorkExpenses: num("revisedWorkExpenses", "Revised work expenses"),
  };
  const extras: HikeExtras = {
    rentChange: num("rentChange", "Rent difference", { signed: true }),
    travelChange: num("travelChange", "Travel difference", { signed: true }),
    otherExpenseChange: num("otherChange", "Other expense difference", { signed: true }),
    joiningBonus: num("joiningBonus", "Joining bonus"),
    retentionBonus: num("retentionBonus", "Retention bonus"),
    relocationCost: num("relocationCost", "Relocation cost"),
    noticeBuyout: num("noticeBuyout", "Notice buyout"),
  };
  const switchOffer: HikeSide = {
    annualAmount: num("switchAmount", "Switch offer amount"),
    variableTarget: num("switchVariable", "Switch variable pay"),
    monthlyWorkExpenses: current.monthlyWorkExpenses,
  };
  const switchExtras: HikeExtras = {
    rentChange: num("switchRentChange", "Switch rent difference", { signed: true }),
    travelChange: num("switchTravelChange", "Switch travel difference", { signed: true }),
    joiningBonus: num("switchJoiningBonus", "Switch joining bonus"),
    relocationCost: num("switchRelocationCost", "Switch relocation cost"),
    noticeBuyout: num("switchNoticeBuyout", "Switch notice buyout"),
  };

  const sides: [HikeSide, HikeFormKey, HikeFormKey][] = [
    [current, "currentVariable", "currentFixed"],
    [revised, "revisedVariable", "revisedFixed"],
  ];
  for (const [side, variableKey, fixedKey] of sides) {
    if (side.annualAmount > 0 && side.variableTarget > side.annualAmount) {
      errors[variableKey] = "Variable pay cannot exceed the annual amount.";
    }
    if (side.fixedGross !== undefined && side.fixedGross > side.annualAmount) {
      errors[fixedKey] = "Fixed salary cannot exceed the annual amount.";
    }
  }
  if (switchOffer.variableTarget > switchOffer.annualAmount) {
    errors.switchVariable = "Variable pay cannot exceed the annual amount.";
  }

  return {
    errors,
    assumptions,
    current,
    revised,
    extras,
    switchOffer,
    switchExtras,
    extraSavings: num("extraSavings", "Extra monthly savings"),
    extraExpenses: num("extraExpenses", "Extra monthly expenses", { signed: true }),
    effectiveMonth: Number(form.effectiveMonth) || 4,
  };
}
