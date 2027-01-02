/**
 * Gratuity estimate under Payment of Gratuity Act formula (15/26 × salary × years).
 * Tax treatment is **highly fact-specific** — we only surface a rough exempt band.
 */

import {
  DEFAULT_GRATUITY_ASSUMPTIONS,
  type GratuityAssumptions,
} from "@/lib/config/gratuity";
import type { GratuityInput, GratuityOutput } from "@/types/gratuity";
import { clampNonNegative } from "@/lib/validation/sanitize";

/** Same numbers as the gratuity calculator “worked example” — keep in sync with UI tests. */
export const GRATUITY_WORKED_EXAMPLE_INPUT: GratuityInput = {
  lastDrawnMonthlySalary: 100_000,
  yearsOfService: 7,
  coveredUnderGratuityAct: true,
};

export function computeGratuity(
  input: GratuityInput,
  assumptions: GratuityAssumptions = DEFAULT_GRATUITY_ASSUMPTIONS
): GratuityOutput {
  const warnings: string[] = [];

  const monthly = clampNonNegative(input.lastDrawnMonthlySalary);
  const years = clampNonNegative(input.yearsOfService);

  if (years < assumptions.minimumYearsForEligibility) {
    warnings.push(
      `Eligibility under the Act generally requires at least ${assumptions.minimumYearsForEligibility} years of service (fixed-term employees can qualify after 1 year; other exceptions apply).`
    );
  }

  // Under the Act a part-year counts only when it exceeds six months.
  const completedYears = Math.floor(years);
  const countedYears = input.coveredUnderGratuityAct
    ? completedYears + (years - completedYears > 0.5 ? 1 : 0)
    : years;

  const factor =
    (assumptions.gratuityDaysPerYear / assumptions.daysInMonthBasis) * countedYears;
  const gratuityAmount = monthly * factor;

  let exemptGratuityEstimate: number;
  if (input.governmentEmployee) {
    exemptGratuityEstimate = gratuityAmount;
    warnings.push(
      "Government gratuity is treated as fully exempt under section 19. Confirm your employer category; this is not a filing computation."
    );
  } else {
    // Outside the Act the exemption is half a month's salary per completed year,
    // with the last drawn salary standing in for the ten-month average.
    const formulaLimit = input.coveredUnderGratuityAct
      ? gratuityAmount
      : (monthly / 2) * completedYears;
    exemptGratuityEstimate = Math.min(
      gratuityAmount,
      formulaLimit,
      assumptions.taxExemptCapCoveredEmployer
    );
    if (!input.coveredUnderGratuityAct) {
      warnings.push(
        "Exemption uses half a month of your last salary per completed year. The rule uses your 10-month average salary."
      );
    }
  }

  const taxableGratuityEstimate = Math.max(0, gratuityAmount - exemptGratuityEstimate);

  warnings.push(
    "Tax on gratuity depends on employer type, covered vs not covered, and salary history. Consult a CA for exact treatment."
  );

  return {
    gratuityAmount,
    taxableGratuityEstimate,
    exemptGratuityEstimate,
    warnings,
  };
}
