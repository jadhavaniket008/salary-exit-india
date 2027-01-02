/**
 * HRA exemption (Schedule III Table Sl. 11, earlier section 10(13A)): minimum of three tests.
 */

import {
  DEFAULT_HRA_ASSUMPTIONS,
  isHraFiftyPercentCity,
  type HraAssumptions,
  type HraTaxYear,
} from "@/lib/config/hra";
import type { HraInput, HraOutput } from "@/types/hra";
import { clampNonNegative } from "@/lib/validation/sanitize";

export const HRA_WORKED_EXAMPLE_INPUT: HraInput = {
  basicAnnual: 8_00_000,
  dearnessAllowanceAnnual: 0,
  hraReceivedAnnual: 3_60_000,
  rentPaidAnnual: 3_00_000,
  metroCity: true,
};

function fiftyPercentApplies(input: HraInput): boolean {
  const taxYear: HraTaxYear = input.taxYear ?? "ty2026_27";
  if (input.city) return isHraFiftyPercentCity(input.city, taxYear);
  return input.metroCity;
}

export function computeHraExemption(
  input: HraInput,
  assumptions: HraAssumptions = DEFAULT_HRA_ASSUMPTIONS
): HraOutput {
  const taxYear: HraTaxYear = input.taxYear ?? "ty2026_27";
  const fifty = fiftyPercentApplies(input);
  const warnings: string[] = [
    "HRA exemption requires old tax regime and actual rent payment proofs. This is an estimate only.",
    taxYear === "ty2026_27"
      ? "From Tax Year 2026-27, Rule 279 lists eight 50% cities: Mumbai, Kolkata, Delhi, Chennai, Hyderabad, Pune, Ahmedabad and Bengaluru."
      : "Up to AY 2026-27, rule 2A of the Income-tax Rules, 1962 listed only Mumbai, Kolkata, Delhi and Chennai for the 50% cap.",
  ];

  const basic = clampNonNegative(input.basicAnnual);
  const da = clampNonNegative(input.dearnessAllowanceAnnual);
  const salary = basic + da;
  const hra = clampNonNegative(input.hraReceivedAnnual);
  const rent = clampNonNegative(input.rentPaidAnnual);

  const testActualHra = hra;
  const testRentMinus10 = Math.max(0, rent - assumptions.rentMinusPercentOfSalary * salary);
  const pct = fifty ? assumptions.metroPercentOfSalary : assumptions.nonMetroPercentOfSalary;
  const testSalaryCap = pct * salary;

  const exemptionAnnual = Math.min(testActualHra, testRentMinus10, testSalaryCap);

  return {
    exemptionAnnual,
    testRentMinus10Percent: testRentMinus10,
    testSalaryPercentCap: testSalaryCap,
    warnings,
  };
}
