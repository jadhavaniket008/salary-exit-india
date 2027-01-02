/**
 * Effect of the 17 September 2026 EPF wage-ceiling change. All contribution
 * arithmetic comes from lib/calculators/pf.ts; this module only lays it out.
 *
 * PF-CEILING-15000 → PF-CEILING-25000, September split per PF-SEPT-2026-SPLIT.
 * Employer contribution is shown on the same 12% base (PF-RATES-2627); the
 * EPS / EPF / EDLI split and administration charges are not broken out.
 */

import { computeEmployeePfFy2026Annual, computeEmployeePfMonthly } from "@/lib/calculators/pf";
import { DEFAULT_PF_ASSUMPTIONS, HISTORICAL_PF_ASSUMPTIONS } from "@/lib/config/pf";

export type EpfMembership = "existing" | "new-from-2026-09-17";

export type EpfCeilingComparison = {
  historical: { monthly: number; taxYear: number };
  transition: { aprilToAugustMonthly: number; september: number; octoberToMarchMonthly: number; taxYear: number };
  current: { monthly: number; taxYear: number };
  /** Change in the employee's monthly PF from the new ceiling. */
  monthlyIncrease: number;
  /** Actual Tax Year 2026–27 employee PF less what the old ceiling would have given. */
  taxYearIncrease: number;
};

export function compareEpfCeiling(input: {
  pfWageMonthly: number;
  applyCeiling: boolean;
  membership: EpfMembership;
}): EpfCeilingComparison {
  const assumptions = { ...DEFAULT_PF_ASSUMPTIONS, applyStatutoryWageCeiling: input.applyCeiling };
  const existing = input.membership === "existing";
  const oldMonthly = existing
    ? computeEmployeePfMonthly(input.pfWageMonthly, {
        ...HISTORICAL_PF_ASSUMPTIONS,
        applyStatutoryWageCeiling: input.applyCeiling,
      })
    : 0;
  const newMonthly = computeEmployeePfMonthly(input.pfWageMonthly, assumptions);
  const year = computeEmployeePfFy2026Annual(input.pfWageMonthly, assumptions, input.membership);
  return {
    historical: { monthly: oldMonthly, taxYear: oldMonthly * 12 },
    transition: {
      aprilToAugustMonthly: year.aprilToAugustMonthly,
      september: year.september,
      octoberToMarchMonthly: year.octoberToMarchMonthly,
      taxYear: year.annual,
    },
    current: { monthly: newMonthly, taxYear: newMonthly * 12 },
    monthlyIncrease: newMonthly - oldMonthly,
    taxYearIncrease: year.annual - oldMonthly * 12,
  };
}
