/**
 * Full annual liability: slab tax → rebate → surcharge (with marginal relief) → cess.
 * Old-regime slabs depend on resident age. New-regime slabs do not.
 * Slabs, rebate, surcharge and cess come from lib/calculators + lib/config/financial-year.ts.
 *
 * Not modelled: special-rate income (capital gains, lottery, etc.), AMT,
 * rounding of total income under the Act, non-resident old-regime treatment beyond
 * using the under-60 slabs.
 */

import { DEFAULT_TAX_SETTINGS } from "@/lib/config/tax-defaults";
import {
  oldRegimeSlabsForAge,
  type FinancialYearConfig,
  type ResidentAgeBand,
} from "@/lib/config/financial-year";
import {
  addCess,
  progressiveTax,
  rebate87ANewRegime,
  rebate87AOldRegime,
} from "@/lib/calculators/income-tax";
import { computeSurcharge, SURCHARGE_BANDS } from "@/lib/calculators/surcharge";
import type { TaxRegime } from "@/types/salary";

export { computeSurcharge, SURCHARGE_BANDS, type SurchargeBand } from "@/lib/calculators/surcharge";

export type Liability = {
  taxableIncome: number;
  slabTax: number;
  rebate: number;
  surcharge: number;
  cess: number;
  total: number;
};

export function computeLiabilityOnTaxableIncome(
  regime: TaxRegime,
  taxableIncomeInput: number,
  fy: FinancialYearConfig = DEFAULT_TAX_SETTINGS.financialYear,
  ageBand: ResidentAgeBand = "under60"
): Liability {
  const taxableIncome = Number.isFinite(taxableIncomeInput) ? Math.max(0, taxableIncomeInput) : 0;
  const slabs = regime === "new" ? fy.newRegimeSlabs : oldRegimeSlabsForAge(fy, ageBand);
  const slabTax = progressiveTax(taxableIncome, slabs);
  const rebate =
    regime === "new"
      ? rebate87ANewRegime(taxableIncome, slabTax, fy)
      : rebate87AOldRegime(taxableIncome, slabTax, fy);
  const afterRebate = Math.max(0, slabTax - rebate);
  const surcharge = computeSurcharge(taxableIncome, afterRebate, slabs, SURCHARGE_BANDS[regime]);
  const cess = addCess(afterRebate + surcharge, fy);
  return { taxableIncome, slabTax, rebate, surcharge, cess, total: afterRebate + surcharge + cess };
}

export type SalaryTaxInput = {
  regime: TaxRegime;
  /** Taxable salary before standard deduction (all employers combined). */
  salaryIncome: number;
  /** Income taxed at slab rates that is not salary, e.g. savings interest. */
  otherIncome?: number;
  /** Old regime: Section 123 (earlier 80C) eligible amounts including employee PF. */
  section80CAmounts?: number;
  /** Old regime: other eligible deductions and exemptions (HRA, 80D, etc.) already limited by the user. */
  otherOldRegimeDeductions?: number;
  /** Resident age band. New regime ignores this. Default under 60. */
  ageBand?: ResidentAgeBand;
};

export function computeSalaryLiability(
  input: SalaryTaxInput,
  fy: FinancialYearConfig = DEFAULT_TAX_SETTINGS.financialYear
): Liability & { standardDeduction: number; deductions: number } {
  const salary = Math.max(0, input.salaryIncome || 0);
  const standard = Math.min(
    salary,
    input.regime === "new" ? fy.standardDeductionNewRegime : fy.standardDeductionOldRegime
  );
  const deductions =
    input.regime === "old"
      ? Math.min(Math.max(0, input.section80CAmounts ?? 0), DEFAULT_TAX_SETTINGS.section80CCap) +
        Math.max(0, input.otherOldRegimeDeductions ?? 0)
      : 0;
  const taxable = Math.max(0, salary - standard - deductions + Math.max(0, input.otherIncome ?? 0));
  return {
    ...computeLiabilityOnTaxableIncome(input.regime, taxable, fy, input.ageBand ?? "under60"),
    standardDeduction: standard,
    deductions,
  };
}
