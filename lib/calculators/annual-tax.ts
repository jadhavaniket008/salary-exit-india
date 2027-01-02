/**
 * Single-regime annual income tax estimate (for in-hand and breakdown flows).
 */

import {
  DEFAULT_TAX_SETTINGS,
  type FinancialYearConfig,
} from "@/lib/config";
import { oldRegimeSlabsForAge, type ResidentAgeBand } from "@/lib/config/financial-year";
import type { TaxRegime } from "@/types/salary";
import {
  addCess,
  progressiveTax,
  rebate87ANewRegime,
  rebate87AOldRegime,
} from "./income-tax";
import { computeSurcharge, SURCHARGE_BANDS } from "./surcharge";

export type AnnualTaxEstimate = {
  taxableIncomeAnnual: number;
  /** Tax after rebate, before surcharge and cess */
  taxAfterRebateBeforeCess: number;
  surchargeAnnual: number;
  cessAnnual: number;
  totalTaxAnnual: number;
};

/**
 * Estimates slab tax, rebate, surcharge and cess for one regime.
 * Old regime: standard deduction, professional tax, 80C cap bucket, optional HRA exemption.
 * New regime: standard deduction only (no PT, 80C or HRA deduction).
 * Sources: Income-tax Act, 2025 section 19(1) Table (standard deduction, tax on employment).
 */
export function estimateAnnualIncomeTax(
  regime: TaxRegime,
  annualGrossSalary: number,
  employeePfAnnual: number,
  fy: FinancialYearConfig,
  options?: {
    otherChapterVIADeductionsAnnual?: number;
    hraExemptionAnnual?: number;
    /** Deductible in the old regime only */
    professionalTaxAnnual?: number;
    /** Resident age band for old-regime slabs. Default under 60. */
    ageBand?: ResidentAgeBand;
  }
): AnnualTaxEstimate {
  const gross = Math.max(0, annualGrossSalary);
  const employeePf = Math.max(0, employeePfAnnual);
  const other = Math.max(0, options?.otherChapterVIADeductionsAnnual ?? 0);
  const chapter80C = Math.min(
    employeePf + other,
    DEFAULT_TAX_SETTINGS.section80CCap
  );
  const hra = Math.max(0, options?.hraExemptionAnnual ?? 0);
  const professionalTax = Math.max(0, options?.professionalTaxAnnual ?? 0);

  const taxableIncomeAnnual =
    regime === "new"
      ? Math.max(0, gross - fy.standardDeductionNewRegime)
      : Math.max(0, gross - fy.standardDeductionOldRegime - professionalTax - chapter80C - hra);
  const slabs =
    regime === "new" ? fy.newRegimeSlabs : oldRegimeSlabsForAge(fy, options?.ageBand ?? "under60");
  const taxBefore = progressiveTax(taxableIncomeAnnual, slabs);
  const rebate =
    regime === "new"
      ? rebate87ANewRegime(taxableIncomeAnnual, taxBefore, fy)
      : rebate87AOldRegime(taxableIncomeAnnual, taxBefore, fy);
  const taxAfterRebateBeforeCess = Math.max(0, taxBefore - rebate);
  const surchargeAnnual = computeSurcharge(
    taxableIncomeAnnual,
    taxAfterRebateBeforeCess,
    slabs,
    SURCHARGE_BANDS[regime]
  );
  const cessAnnual = addCess(taxAfterRebateBeforeCess + surchargeAnnual, fy);

  return {
    taxableIncomeAnnual,
    taxAfterRebateBeforeCess,
    surchargeAnnual,
    cessAnnual,
    totalTaxAnnual: taxAfterRebateBeforeCess + surchargeAnnual + cessAnnual,
  };
}
