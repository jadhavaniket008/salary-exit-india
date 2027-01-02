/**
 * Old vs new tax regime comparison (estimator).
 */

import {
  DEFAULT_TAX_SETTINGS,
  type FinancialYearConfig,
} from "@/lib/config";
import { oldRegimeSlabsForAge, type ResidentAgeBand } from "@/lib/config/financial-year";
import type { TaxComparisonInput, TaxComparisonOutput, RegimeTaxBreakdown } from "@/types/tax";
import {
  addCess,
  progressiveTax,
  rebate87ANewRegime,
  rebate87AOldRegime,
} from "./income-tax";
import { computeSurcharge, SURCHARGE_BANDS } from "./surcharge";

/** Worked example aligned with the tax regime comparison calculator page. */
export const TAX_REGIME_WORKED_EXAMPLE_INPUT: TaxComparisonInput = {
  annualGrossSalary: 18_00_000,
  employeePfAnnual: 1_50_000,
  otherChapterVIADeductionsAnnual: 0,
  hraExemptionAnnual: 2_00_000,
};

function buildBreakdownOld(
  taxableIncome: number,
  fy: FinancialYearConfig,
  ageBand: ResidentAgeBand = "under60"
): RegimeTaxBreakdown {
  const slabs = oldRegimeSlabsForAge(fy, ageBand);
  const incomeTaxBeforeRebate = progressiveTax(taxableIncome, slabs);
  const rebate87A = rebate87AOldRegime(taxableIncome, incomeTaxBeforeRebate, fy);
  const incomeTaxAfterRebate = Math.max(0, incomeTaxBeforeRebate - rebate87A);
  const surcharge = computeSurcharge(
    taxableIncome,
    incomeTaxAfterRebate,
    slabs,
    SURCHARGE_BANDS.old
  );
  const cess = addCess(incomeTaxAfterRebate + surcharge, fy);
  return {
    taxableIncomeAnnual: taxableIncome,
    incomeTaxBeforeRebate,
    rebate87A,
    incomeTaxAfterRebate,
    surcharge,
    cess,
    totalTaxAnnual: incomeTaxAfterRebate + surcharge + cess,
  };
}

function buildBreakdownNew(
  taxableIncome: number,
  fy: FinancialYearConfig
): RegimeTaxBreakdown {
  const incomeTaxBeforeRebate = progressiveTax(taxableIncome, fy.newRegimeSlabs);
  const rebate87A = rebate87ANewRegime(taxableIncome, incomeTaxBeforeRebate, fy);
  const incomeTaxAfterRebate = Math.max(0, incomeTaxBeforeRebate - rebate87A);
  const surcharge = computeSurcharge(
    taxableIncome,
    incomeTaxAfterRebate,
    fy.newRegimeSlabs,
    SURCHARGE_BANDS.new
  );
  const cess = addCess(incomeTaxAfterRebate + surcharge, fy);
  return {
    taxableIncomeAnnual: taxableIncome,
    incomeTaxBeforeRebate,
    rebate87A,
    incomeTaxAfterRebate,
    surcharge,
    cess,
    totalTaxAnnual: incomeTaxAfterRebate + surcharge + cess,
  };
}

export function compareTaxRegimes(
  input: TaxComparisonInput,
  fy: FinancialYearConfig = DEFAULT_TAX_SETTINGS.financialYear
): TaxComparisonOutput {
  const warnings: string[] = [
    "Surcharge above ₹50 lakh and rebate marginal relief are included; perquisites and special-rate income are not. Values are estimates only.",
  ];

  const gross = Math.max(0, input.annualGrossSalary);
  const employeePf = Math.max(0, input.employeePfAnnual ?? 0);
  const otherViA = Math.max(0, input.otherChapterVIADeductionsAnnual ?? 0);
  const chapter80C = Math.min(
    employeePf + otherViA,
    DEFAULT_TAX_SETTINGS.section80CCap
  );
  const hraExempt = Math.max(0, input.hraExemptionAnnual ?? 0);
  const professionalTax = Math.max(0, input.professionalTaxAnnual ?? 0);

  const taxableOld = Math.max(
    0,
    gross -
      fy.standardDeductionOldRegime -
      professionalTax -
      chapter80C -
      hraExempt
  );

  const taxableNew = Math.max(0, gross - fy.standardDeductionNewRegime);

  const oldRegime = buildBreakdownOld(taxableOld, fy, input.ageBand ?? "under60");
  const newRegime = buildBreakdownNew(taxableNew, fy);

  const lowerRegime =
    oldRegime.totalTaxAnnual <= newRegime.totalTaxAnnual ? "old" : "new";
  const annualSavingsIfChooseLower = Math.abs(
    oldRegime.totalTaxAnnual - newRegime.totalTaxAnnual
  );

  return {
    oldRegime,
    newRegime,
    lowerRegime,
    annualSavingsIfChooseLower,
    warnings,
  };
}
