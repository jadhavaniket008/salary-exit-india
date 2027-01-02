/**
 * One salary package → monthly bank credit and annual cash, shared by the hike,
 * city, negotiation and challenge tools. PF comes from lib/calculators/pf.ts and
 * tax from lib/financial/tax/liability.ts.
 *
 * Convention: monthly take-home covers fixed pay only, with tax on fixed pay
 * spread evenly over 12 months. Variable pay is shown separately, net of the
 * extra tax it causes. Variable pay is never treated as guaranteed.
 */

import { computeEmployeePfFy2026Annual, computeEmployeePfMonthly } from "@/lib/calculators/pf";
import { smallestAmountMeeting } from "@/lib/calculators/search";
import { DEFAULT_PF_ASSUMPTIONS } from "@/lib/config/pf";
import { DEFAULT_PROFESSIONAL_TAX_ANNUAL_ESTIMATE } from "@/lib/config/professional-tax";
import { computeSalaryLiability } from "@/lib/financial/tax/liability";
import { clampNonNegative } from "@/lib/validation/sanitize";
import type { TaxRegime } from "@/types/salary";

export { smallestAmountMeeting };

/** How employee PF is deducted. */
export type PfMode = "statutory-ceiling" | "full-basic" | "none" | "custom";

export type SalaryPackage = {
  /** Annual fixed cash gross, excluding employer PF, gratuity, insurance and variable pay. */
  fixedGross: number;
  /** Annual target variable pay at 100% payout. */
  variableTarget: number;
  /** Annual Basic + DA, used for PF. */
  basic: number;
  pfMode: PfMode;
  customEmployeePfAnnual?: number;
  regime: TaxRegime;
  professionalTax?: number;
  /** Old regime only: deductions beyond standard deduction, PF and professional tax. */
  otherOldRegimeDeductions?: number;
  /** When the user knows actual monthly credit, it replaces the modelled figure. */
  monthlyTakeHomeOverride?: number;
};

export type PackageResult = {
  monthlyGross: number;
  monthlyPf: number;
  monthlyProfessionalTax: number;
  monthlyTax: number;
  monthlyTakeHome: number;
  annualFixedTakeHome: number;
  variableGross: number;
  variableTax: number;
  variableNet: number;
  /** Fixed take-home × 12 plus net variable at the chosen payout. */
  annualCash: number;
  annualTax: number;
  annualEmployeePf: number;
  usedOverride: boolean;
};

export function employeePf(basicAnnual: number, mode: PfMode, customAnnual = 0) {
  const basicMonthly = clampNonNegative(basicAnnual) / 12;
  if (mode === "none") return { monthly: 0, taxYear: 0 };
  if (mode === "custom") {
    const annual = clampNonNegative(customAnnual);
    return { monthly: annual / 12, taxYear: annual };
  }
  const assumptions = {
    ...DEFAULT_PF_ASSUMPTIONS,
    applyStatutoryWageCeiling: mode === "statutory-ceiling",
  };
  return {
    monthly: computeEmployeePfMonthly(basicMonthly, assumptions),
    // Old-regime tax uses the Tax Year total, which includes the pre-17-Sep-2026 ceiling months.
    taxYear:
      mode === "statutory-ceiling"
        ? computeEmployeePfFy2026Annual(basicMonthly, assumptions).annual
        : computeEmployeePfMonthly(basicMonthly, assumptions) * 12,
  };
}

export function annualProfessionalTax(pkg: SalaryPackage) {
  return pkg.fixedGross > 0
    ? clampNonNegative(pkg.professionalTax ?? DEFAULT_PROFESSIONAL_TAX_ANNUAL_ESTIMATE)
    : 0;
}

/** Professional tax paid is deductible from salary in the old regime (ITA 2025 s.19). */
export function oldRegimeDeductions(pkg: SalaryPackage) {
  return clampNonNegative(pkg.otherOldRegimeDeductions ?? 0) + annualProfessionalTax(pkg);
}

export function evaluatePackage(pkg: SalaryPackage, variablePayoutPercent: number): PackageResult {
  const fixedGross = clampNonNegative(pkg.fixedGross);
  const variableGross =
    clampNonNegative(pkg.variableTarget) * (clampNonNegative(variablePayoutPercent) / 100);
  const pf = employeePf(pkg.basic, pkg.pfMode, pkg.customEmployeePfAnnual);
  const pt = annualProfessionalTax(pkg);

  const liability = (salaryIncome: number) =>
    computeSalaryLiability({
      regime: pkg.regime,
      salaryIncome,
      section80CAmounts: pf.taxYear,
      otherOldRegimeDeductions: oldRegimeDeductions(pkg),
    }).total;

  const taxOnFixed = liability(fixedGross);
  const annualTax = liability(fixedGross + variableGross);
  const variableTax = Math.max(0, annualTax - taxOnFixed);

  const modelledMonthly = fixedGross / 12 - pf.monthly - pt / 12 - taxOnFixed / 12;
  const usedOverride = pkg.monthlyTakeHomeOverride !== undefined;
  const monthlyTakeHome = usedOverride
    ? clampNonNegative(pkg.monthlyTakeHomeOverride ?? 0)
    : modelledMonthly;
  const variableNet = variableGross - variableTax;

  return {
    monthlyGross: fixedGross / 12,
    monthlyPf: pf.monthly,
    monthlyProfessionalTax: pt / 12,
    monthlyTax: taxOnFixed / 12,
    monthlyTakeHome,
    annualFixedTakeHome: monthlyTakeHome * 12,
    variableGross,
    variableTax,
    variableNet,
    annualCash: monthlyTakeHome * 12 + variableNet,
    annualTax,
    annualEmployeePf: pf.monthly * 12,
    usedOverride,
  };
}

/** Default Basic share of CTC used only when the user does not know their Basic. */
export const DEFAULT_BASIC_SHARE_OF_CTC = 0.4;
/** Gratuity accrual often shown inside CTC: 15/26 of a month's Basic per year of service. */
export const GRATUITY_ACCRUAL_RATE = 15 / 26 / 12;

export type CtcSplit = {
  fixedGross: number;
  basic: number;
  employerPf: number;
  gratuity: number;
};

/** Estimate the fixed cash gross inside a CTC figure. Every assumption is editable upstream. */
export function splitCtc(input: {
  annualCtc: number;
  variableTarget?: number;
  basic?: number;
  pfMode?: PfMode;
  includeGratuity?: boolean;
  otherEmployerCosts?: number;
}): CtcSplit {
  const ctc = clampNonNegative(input.annualCtc);
  const basic = clampNonNegative(input.basic ?? ctc * DEFAULT_BASIC_SHARE_OF_CTC);
  const pfMode = input.pfMode ?? "statutory-ceiling";
  // Employer contribution mirrors the employee contribution basis in this estimate.
  const employerPf = pfMode === "none" || pfMode === "custom" ? 0 : employeePf(basic, pfMode).monthly * 12;
  const gratuity = input.includeGratuity === false ? 0 : basic * GRATUITY_ACCRUAL_RATE;
  const fixedGross = Math.max(
    0,
    ctc -
      clampNonNegative(input.variableTarget ?? 0) -
      employerPf -
      gratuity -
      clampNonNegative(input.otherEmployerCosts ?? 0)
  );
  return { fixedGross, basic: Math.min(basic, fixedGross), employerPf, gratuity };
}

/**
 * Smallest CTC whose modelled monthly take-home reaches the target, holding the
 * variable share of CTC, Basic share, PF mode and regime constant.
 * Returns null when the target is above the search ceiling.
 */
export function requiredCtcForMonthlyTakeHome(input: {
  targetMonthlyTakeHome: number;
  regime: TaxRegime;
  pfMode?: PfMode;
  basicShareOfCtc?: number;
  variableShareOfCtc?: number;
  professionalTax?: number;
  includeGratuity?: boolean;
}): number | null {
  const target = clampNonNegative(input.targetMonthlyTakeHome);
  if (target === 0) return 0;
  const variableShare = Math.min(0.9, clampNonNegative(input.variableShareOfCtc ?? 0));
  const basicShare = input.basicShareOfCtc ?? DEFAULT_BASIC_SHARE_OF_CTC;
  const takeHome = (ctc: number) => {
    const variableTarget = ctc * variableShare;
    const split = splitCtc({
      annualCtc: ctc,
      variableTarget,
      basic: ctc * basicShare,
      pfMode: input.pfMode,
      includeGratuity: input.includeGratuity,
    });
    return evaluatePackage(
      {
        fixedGross: split.fixedGross,
        variableTarget,
        basic: split.basic,
        pfMode: input.pfMode ?? "statutory-ceiling",
        regime: input.regime,
        professionalTax: input.professionalTax,
      },
      0
    ).monthlyTakeHome;
  };

  return smallestAmountMeeting(takeHome, target);
}
