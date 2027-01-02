/** String form state → validated engine input. Pure; values never leave the browser. */

import { MAX_AMOUNT, parseAmount, type ParseOptions } from "@/lib/financial/money";
import type { TaxRegime } from "@/types/salary";
import { PAY_MATRIX, cellPay, isPayLevel, type PayLevel } from "./pay-matrix";
import {
  CURRENT_DA_PERCENT,
  DA_RATES,
  suggestedCgegisGroup,
  type CgegisGroup,
  type CityClass,
} from "./rates";
import type { GovSalaryInput, PensionScheme, ScenarioAssumptions } from "./salary";
import type { UpsExit, UpsInput } from "./ups";

export type PaySource = "matrix" | "custom";
export type DaChoice = keyof typeof DA_RATES | "custom";

export type GovFormValues = {
  level: PayLevel | "";
  paySource: PaySource;
  cell: string;
  customBasic: string;
  cityClass: CityClass;
  pensionScheme: PensionScheme;
  daChoice: DaChoice;
  customDa: string;
  governmentAccommodation: boolean;
  transport: "auto" | "listed" | "other" | "none";
  transportOverride: string;
  otherAllowances: string;
  cghsMember: boolean;
  cghsOverride: string;
  cgegisChoice: "auto" | CgegisGroup | "none";
  cgegisOverride: string;
  professionalTax: string;
  otherDeductions: string;
  regime: TaxRegime;
  monthlyRent: string;
  rentInHalfSalaryCity: boolean;
  section123: string;
  otherOldDeductions: string;
};

export const EMPTY_GOV_FORM: GovFormValues = {
  level: "",
  paySource: "matrix",
  cell: "1",
  customBasic: "",
  cityClass: "X",
  pensionScheme: "nps",
  daChoice: "2026-07",
  customDa: "",
  governmentAccommodation: false,
  transport: "auto",
  transportOverride: "",
  otherAllowances: "",
  cghsMember: true,
  cghsOverride: "",
  cgegisChoice: "auto",
  cgegisOverride: "",
  professionalTax: "",
  otherDeductions: "",
  regime: "new",
  monthlyRent: "",
  rentInHalfSalaryCity: false,
  section123: "",
  otherOldDeductions: "",
};

/** Illustrative example: entry pay of Level 6 in a class X city. */
export const EXAMPLE_GOV_FORM: GovFormValues = { ...EMPTY_GOV_FORM, level: "6" };

export type FieldErrors = Partial<Record<string, string>>;

export type Parsed<T> = { value: T | null; errors: FieldErrors };

function reader(errors: FieldErrors) {
  return (key: string, raw: string, options: ParseOptions): number | null => {
    const parsed = parseAmount(raw, options);
    if (!parsed.ok) {
      errors[key] = parsed.error;
      return null;
    }
    return parsed.value;
  };
}

/** `value` is null while the pay level or a required amount is missing or invalid. */
export function parseGovForm(form: GovFormValues): Parsed<GovSalaryInput> {
  const errors: FieldErrors = {};
  const read = reader(errors);
  /** Blank means "use the suggested rate"; a typed value must be valid. */
  const override = (key: string, raw: string, label: string) =>
    raw.trim() === "" ? null : read(key, raw, { label, max: 1_000_000 });
  const optional = (key: string, raw: string, label: string) => read(key, raw, { label, fallback: 0 }) ?? 0;

  const level = isPayLevel(form.level) ? form.level : null;

  let basicPay: number | null = null;
  if (form.paySource === "custom") {
    basicPay = form.customBasic.trim() === ""
      ? null
      : read("customBasic", form.customBasic, { label: "Basic pay", min: 1, max: MAX_AMOUNT });
  } else if (level) {
    basicPay = cellPay(level, Number(form.cell));
    if (basicPay === null) errors.cell = `Level ${level} has cells 1 to ${PAY_MATRIX[level].length}.`;
  }

  let daPercent: number | null = CURRENT_DA_PERCENT;
  if (form.daChoice === "custom") {
    daPercent = read("customDa", form.customDa, { label: "DA rate", max: 500 });
  } else {
    daPercent = DA_RATES[form.daChoice].percent;
  }

  const transportOverride = override("transportOverride", form.transportOverride, "Transport allowance");
  const cghsOverride = override("cghsOverride", form.cghsOverride, "CGHS subscription");
  const cgegisOverride = override("cgegisOverride", form.cgegisOverride, "CGEGIS subscription");
  const otherAllowances = optional("otherAllowances", form.otherAllowances, "Other allowances");
  const professionalTax = optional("professionalTax", form.professionalTax, "Professional tax");
  const otherDeductions = optional("otherDeductions", form.otherDeductions, "Other deductions");
  const old = form.regime === "old";
  const monthlyRent = old ? optional("monthlyRent", form.monthlyRent, "Monthly rent") : 0;
  const section123Annual = old ? optional("section123", form.section123, "Section 123 amount") : 0;
  const otherOldDeductionsAnnual = old
    ? optional("otherOldDeductions", form.otherOldDeductions, "Other old-regime deductions")
    : 0;

  if (!level || basicPay === null || daPercent === null || Object.keys(errors).length > 0) {
    return { value: null, errors };
  }

  return {
    errors,
    value: {
      level,
      basicPay,
      daPercent,
      cityClass: form.cityClass,
      governmentAccommodation: form.governmentAccommodation,
      transport: form.transport === "auto" ? (form.cityClass === "X" ? "listed" : "other") : form.transport,
      transportOverride,
      otherAllowances,
      pensionScheme: form.pensionScheme,
      cghsMember: form.cghsMember,
      cghsOverride,
      cgegisGroup: form.cgegisChoice === "auto" ? suggestedCgegisGroup(level) : form.cgegisChoice,
      cgegisOverride,
      professionalTax,
      otherDeductions,
      regime: form.regime,
      monthlyRent,
      rentInHalfSalaryCity: form.rentInHalfSalaryCity,
      section123Annual,
      otherOldDeductionsAnnual,
      hraPercentOverride: null,
    },
  };
}

export type ScenarioFormValues = { fitmentFactor: string; daPercent: string; hraPercent: string };

/** No fitment factor is prefilled: none has been announced or proposed by the Commission. */
export const EMPTY_SCENARIO_FORM: ScenarioFormValues = { fitmentFactor: "", daPercent: "0", hraPercent: "" };

export function parseScenarioForm(form: ScenarioFormValues): Parsed<ScenarioAssumptions> {
  const errors: FieldErrors = {};
  const read = reader(errors);
  const fitmentFactor = form.fitmentFactor.trim() === ""
    ? null
    : read("fitmentFactor", form.fitmentFactor, { label: "Fitment factor", min: 1, max: 10 });
  const daPercent = read("scenarioDa", form.daPercent, { label: "Assumed DA rate", fallback: 0, max: 500 });
  const hraBlank = form.hraPercent.trim() === "";
  const hraPercent = hraBlank ? null : read("scenarioHra", form.hraPercent, { label: "Assumed HRA rate", max: 100 });

  if (fitmentFactor === null || daPercent === null || (!hraBlank && hraPercent === null)) {
    return { value: null, errors };
  }
  return { errors, value: { fitmentFactor, daPercent, hraPercent } };
}

export type UpsFormValues = {
  averageBasicPay: string;
  years: string;
  months: string;
  exit: UpsExit;
  corpusPercent: string;
  finalBasicPay: string;
  finalDaPercent: string;
};

export const EMPTY_UPS_FORM: UpsFormValues = {
  averageBasicPay: "",
  years: "",
  months: "",
  exit: "superannuation",
  corpusPercent: "100",
  finalBasicPay: "",
  finalDaPercent: String(CURRENT_DA_PERCENT),
};

export function parseUpsForm(form: UpsFormValues): Parsed<UpsInput> {
  const errors: FieldErrors = {};
  const read = reader(errors);
  const averageBasicPay = form.averageBasicPay.trim() === ""
    ? null
    : read("averageBasicPay", form.averageBasicPay, { label: "Average basic pay", min: 1 });
  const years = form.years.trim() === "" ? null : read("years", form.years, { label: "Years of service", max: 50 });
  const months = read("months", form.months, { label: "Extra months", fallback: 0, max: 11 });
  const corpus = read("corpusPercent", form.corpusPercent, { label: "Corpus share", fallback: 100, max: 1_000 });
  const finalBasic = form.finalBasicPay.trim() === ""
    ? averageBasicPay
    : read("finalBasicPay", form.finalBasicPay, { label: "Basic pay on retirement", min: 1 });
  const finalDa = read("finalDaPercent", form.finalDaPercent, {
    label: "DA rate on retirement",
    fallback: CURRENT_DA_PERCENT,
    max: 500,
  });

  if (years !== null && !Number.isInteger(years)) errors.years = "Enter whole years; use the months field for the rest.";
  if (months !== null && !Number.isInteger(months)) errors.months = "Enter whole months.";

  if (
    averageBasicPay === null || years === null || months === null || corpus === null ||
    finalBasic === null || finalDa === null || Object.keys(errors).length > 0
  ) {
    return { value: null, errors };
  }
  return {
    errors,
    value: {
      averageBasicPay,
      qualifyingMonths: years * 12 + months,
      exit: form.exit,
      benchmarkCorpusPercent: corpus,
      finalBasicPay: finalBasic,
      finalDaPercent: finalDa,
    },
  };
}
