/**
 * Offer breakdown for the recruiter demo and the pilot API. Pure: all salary,
 * PF and tax maths comes from lib/financial/salary/package.ts.
 *
 * Fixed CTC excludes variable pay and joining bonus, and is assumed to include
 * employer PF and gratuity accrual.
 */

import { formatInr } from "@/lib/format-inr";
import { evaluatePackage, splitCtc, type SalaryPackage } from "@/lib/financial/salary/package";
import { MAX_AMOUNT } from "@/lib/financial/money";
import { DEFAULT_PROFESSIONAL_TAX_ANNUAL_ESTIMATE } from "@/lib/config/professional-tax";
import type { TaxRegime } from "@/types/salary";

export const MIN_FIXED_CTC = 100_000;
export const MIN_BASIC_SHARE_PERCENT = 10;
export const MAX_BASIC_SHARE_PERCENT = 80;
export const MAX_ROLE_TITLE_LENGTH = 80;
export const OFFER_RULE_LABEL = "Tax Year 2026–27";

export const OFFER_ASSUMPTIONS: readonly string[] = [
  `${OFFER_RULE_LABEL} rules for a resident individual below 60, working the full Tax Year with no other income.`,
  "Fixed CTC includes employer PF and gratuity accrual (15/26 of a month’s Basic per year).",
  "PF is 12% of Basic, limited to the statutory wage ceiling.",
  `Professional tax is taken as ${formatInr(DEFAULT_PROFESSIONAL_TAX_ANNUAL_ESTIMATE)} a year; the actual amount depends on the state.`,
  "Old regime: only the standard deduction, employee PF and professional tax are claimed. HRA and other deductions are not included.",
  "Insurance, meal cards and other employer costs inside CTC are not modelled.",
];

export type OfferInput = {
  roleTitle: string;
  fixedCtc: number;
  variablePay: number;
  joiningBonus: number;
  basicSharePercent: number;
  regime: TaxRegime;
};

export type OfferFields = {
  roleTitle: string;
  fixedCtc: string;
  variablePay: string;
  joiningBonus: string;
  basicSharePercent: string;
  regime: string;
};

export type OfferFieldErrors = Partial<Record<keyof OfferFields, string>>;

export type OfferValidation =
  | { ok: true; value: OfferInput }
  | { ok: false; errors: OfferFieldErrors };

export type OfferBreakdown = {
  fixedGross: number;
  basic: number;
  employerPf: number;
  gratuity: number;
  monthlyGross: number;
  monthlyPf: number;
  monthlyProfessionalTax: number;
  monthlyTax: number;
  monthlyTakeHome: number;
  annualFixedTakeHome: number;
  variableGross: number;
  variableTax: number;
  variableNet: number;
  joiningBonus: number;
  joiningBonusTax: number;
  joiningBonusNet: number;
  /** Tax on fixed pay, full variable pay and the joining bonus together. */
  annualTax: number;
  /** Fixed take-home plus variable at 100% payout, after tax. */
  recurringAnnualCash: number;
  /** Recurring cash plus the one-time joining bonus, after tax. */
  firstYearCash: number;
};

/** Plain digits, or digits grouped with commas in Indian or international style. */
const AMOUNT_PATTERN = /^(\d+|\d{1,3}(,\d{3})+|\d{1,2}(,\d{2})*,\d{3})(\.\d+)?$/;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

type NumberRule = { label: string; min: number; max: number; blank?: number; rangeError?: string };

function parseStrict(raw: string, rule: NumberRule): { value: number } | { error: string } {
  const text = raw.replace(/₹/g, "").trim();
  if (text === "") {
    return rule.blank === undefined ? { error: `${rule.label} is required.` } : { value: rule.blank };
  }
  if (text.startsWith("-")) return { error: `${rule.label} cannot be negative.` };
  if (!AMOUNT_PATTERN.test(text)) {
    return { error: `${rule.label} must be a plain number, for example 1200000.` };
  }
  const value = Number(text.replace(/,/g, ""));
  if (value < rule.min || value > rule.max) {
    return {
      error:
        rule.rangeError ??
        (value > rule.max
          ? `${rule.label} is larger than this tool supports.`
          : `${rule.label} must be at least ${formatInr(rule.min)}.`),
    };
  }
  return { value };
}

export function validateOfferFields(fields: OfferFields): OfferValidation {
  const errors: OfferFieldErrors = {};

  const roleTitle = fields.roleTitle.trim();
  if (roleTitle === "") errors.roleTitle = "Role title is required.";
  else if (roleTitle.length > MAX_ROLE_TITLE_LENGTH) {
    errors.roleTitle = `Role title must be ${MAX_ROLE_TITLE_LENGTH} characters or fewer.`;
  } else if (CONTROL_CHARACTERS.test(roleTitle)) {
    errors.roleTitle = "Role title cannot contain line breaks or control characters.";
  }

  const number = (key: keyof OfferFields, rule: NumberRule) => {
    const parsed = parseStrict(fields[key], rule);
    if ("error" in parsed) {
      errors[key] = parsed.error;
      return 0;
    }
    return parsed.value;
  };

  const fixedCtc = number("fixedCtc", { label: "Fixed CTC", min: MIN_FIXED_CTC, max: MAX_AMOUNT });
  const variablePay = number("variablePay", { label: "Variable pay", min: 0, max: MAX_AMOUNT, blank: 0 });
  const joiningBonus = number("joiningBonus", { label: "Joining bonus", min: 0, max: MAX_AMOUNT, blank: 0 });
  const basicSharePercent = number("basicSharePercent", {
    label: "Basic share",
    min: MIN_BASIC_SHARE_PERCENT,
    max: MAX_BASIC_SHARE_PERCENT,
    rangeError: `Basic share must be between ${MIN_BASIC_SHARE_PERCENT}% and ${MAX_BASIC_SHARE_PERCENT}%.`,
  });

  const regime = fields.regime.trim().toLowerCase();
  if (regime !== "new" && regime !== "old") errors.regime = "Regime must be new or old.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      roleTitle,
      fixedCtc,
      variablePay,
      joiningBonus,
      basicSharePercent,
      regime: regime as TaxRegime,
    },
  };
}

export function computeOffer(input: Omit<OfferInput, "roleTitle">): OfferBreakdown {
  const split = splitCtc({
    annualCtc: input.fixedCtc,
    basic: (input.fixedCtc * input.basicSharePercent) / 100,
    pfMode: "statutory-ceiling",
  });
  const pkg: SalaryPackage = {
    fixedGross: split.fixedGross,
    variableTarget: input.variablePay,
    basic: split.basic,
    pfMode: "statutory-ceiling",
    regime: input.regime,
  };
  const recurring = evaluatePackage(pkg, 100);
  // The bonus is taxed on top of fixed pay and full variable pay, so the parts add up to the annual tax.
  const withBonus = evaluatePackage({ ...pkg, variableTarget: input.variablePay + input.joiningBonus }, 100);
  const joiningBonusTax = Math.max(0, withBonus.annualTax - recurring.annualTax);
  const joiningBonusNet = input.joiningBonus - joiningBonusTax;

  return {
    fixedGross: split.fixedGross,
    basic: split.basic,
    employerPf: split.employerPf,
    gratuity: split.gratuity,
    monthlyGross: recurring.monthlyGross,
    monthlyPf: recurring.monthlyPf,
    monthlyProfessionalTax: recurring.monthlyProfessionalTax,
    monthlyTax: recurring.monthlyTax,
    monthlyTakeHome: recurring.monthlyTakeHome,
    annualFixedTakeHome: recurring.annualFixedTakeHome,
    variableGross: recurring.variableGross,
    variableTax: recurring.variableTax,
    variableNet: recurring.variableNet,
    joiningBonus: input.joiningBonus,
    joiningBonusTax,
    joiningBonusNet,
    annualTax: withBonus.annualTax,
    recurringAnnualCash: recurring.annualCash,
    firstYearCash: recurring.annualCash + joiningBonusNet,
  };
}

/** Candidate-facing plain-language explanation. */
export function explainOffer(input: OfferInput, result: OfferBreakdown): string[] {
  const lines = [
    `Your fixed CTC is ${formatInr(input.fixedCtc)} a year. About ${formatInr(result.employerPf)} of it is the employer’s PF contribution and ${formatInr(result.gratuity)} is gratuity accrual, so neither arrives in your monthly salary. Gratuity is paid only if you meet the eligibility conditions.`,
    `The estimated fixed gross salary is ${formatInr(result.monthlyGross)} a month. After employee PF, professional tax and income tax, the estimated bank credit is ${formatInr(result.monthlyTakeHome)} a month.`,
  ];
  if (input.variablePay > 0) {
    lines.push(
      `Variable pay of ${formatInr(input.variablePay)} is a target, not a guarantee. If paid in full, it adds about ${formatInr(result.variableNet)} after tax over the year. It is not part of the monthly figure.`
    );
  }
  if (input.joiningBonus > 0) {
    lines.push(
      `The joining bonus of ${formatInr(input.joiningBonus)} is paid once and is taxable: about ${formatInr(result.joiningBonusNet)} after tax. Check the offer letter for repayment (clawback) terms.`
    );
  }
  return lines;
}

export function offerSummaryRows(result: OfferBreakdown): { label: string; value: number }[] {
  return [
    { label: "Fixed gross salary (annual)", value: result.fixedGross },
    { label: "Basic (annual)", value: result.basic },
    { label: "Employer PF in CTC (annual)", value: result.employerPf },
    { label: "Gratuity accrual in CTC (annual)", value: result.gratuity },
    { label: "Employee PF (monthly)", value: result.monthlyPf },
    { label: "Professional tax (monthly)", value: result.monthlyProfessionalTax },
    { label: "Income tax on fixed pay (monthly)", value: result.monthlyTax },
    { label: "Take-home from fixed pay (monthly)", value: result.monthlyTakeHome },
    { label: "Variable after tax, if paid in full", value: result.variableNet },
    { label: "Joining bonus after tax (one time)", value: result.joiningBonusNet },
    { label: "First-year cash after tax", value: result.firstYearCash },
  ];
}

/** Illustrative values for the demo’s “Load example” button and worked example. */
export const EXAMPLE_OFFER: OfferFields = {
  roleTitle: "Product Analyst (illustrative)",
  fixedCtc: "1800000",
  variablePay: "180000",
  joiningBonus: "100000",
  basicSharePercent: "40",
  regime: "new",
};

export const EXAMPLE_ALTERNATIVE: OfferFields = {
  ...EXAMPLE_OFFER,
  fixedCtc: "1900000",
  variablePay: "80000",
  joiningBonus: "",
  basicSharePercent: "50",
};
