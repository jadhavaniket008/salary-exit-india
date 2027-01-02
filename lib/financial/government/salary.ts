/**
 * Monthly Central Government (7th CPC) salary estimate, plus the user's own
 * hypothetical 8th CPC fitment-factor scenario. Pure functions.
 *
 * Simplifications, all stated on screen: the current month is repeated twelve
 * times for tax; transport allowance is treated as fully taxable; resident below
 * 60; the Government's own NPS/UPS contribution is treated as deductible
 * (TAX-DED-124-2627, within 14% of basic + DA).
 */

import { computeHraExemption } from "@/lib/calculators/hra";
import { computeSalaryLiability } from "@/lib/financial/tax/liability";
import type { TaxRegime } from "@/types/salary";
import type { PayLevel } from "./pay-matrix";
import {
  CGEGIS_MONTHLY,
  EMPLOYER_RETIRAL_TAXFREE_CAP,
  HRA_MINIMUM,
  NPS_EMPLOYEE_RATE,
  NPS_GOVERNMENT_RATE,
  NPS_OWN_DEDUCTION_CAP,
  UPS_EMPLOYEE_RATE,
  UPS_GOVERNMENT_RATE,
  UPS_POOL_RATE_ESTIMATE,
  hraPercentFor,
  suggestedCghs,
  suggestedTransportAllowance,
  type CgegisGroup,
  type CityClass,
  type TransportPlace,
} from "./rates";

export type PensionScheme = "nps" | "ups" | "none";

export type GovSalaryInput = {
  level: PayLevel;
  basicPay: number;
  daPercent: number;
  cityClass: CityClass;
  governmentAccommodation: boolean;
  /** "none": no transport allowance (for example, official transport). */
  transport: TransportPlace | "none";
  /** Base amount before DA; null uses the suggested table. */
  transportOverride: number | null;
  /** Other taxable allowances per month, entered by the user. */
  otherAllowances: number;
  pensionScheme: PensionScheme;
  cghsMember: boolean;
  cghsOverride: number | null;
  cgegisGroup: CgegisGroup | "none";
  cgegisOverride: number | null;
  professionalTax: number;
  otherDeductions: number;
  regime: TaxRegime;
  monthlyRent: number;
  /** Rented home is in one of the eight 50%-limit cities (TAX-HRA-2627). */
  rentInHalfSalaryCity: boolean;
  section123Annual: number;
  otherOldDeductionsAnnual: number;
  /** Scenarios only: HRA as a flat per cent of basic, with no 7th CPC minimum. */
  hraPercentOverride: number | null;
};

export type GovSalaryResult = {
  basicPay: number;
  daPercent: number;
  da: number;
  hraPercent: number;
  hra: number;
  hraAtMinimum: boolean;
  transportBase: number;
  /** False when the base comes from the SECONDARY-ONLY table. */
  transportConfirmed: boolean;
  transportDa: number;
  otherAllowances: number;
  gross: number;
  employeePension: number;
  governmentPension: number;
  /** UPS pool contribution (estimated 8.5%); never part of take-home. */
  poolContribution: number;
  cghs: number;
  cgegis: number;
  professionalTax: number;
  otherDeductions: number;
  monthlyTax: number;
  totalDeductions: number;
  takeHome: number;
  annual: {
    gross: number;
    taxableIncome: number;
    tax: number;
    takeHome: number;
    hraExemption: number;
    standardDeduction: number;
    /** Employer contribution above the retirement perquisite cap, taxed. */
    taxablePerquisite: number;
  };
};

/** DA-2026-07: fractions of 50 paise and above round up. */
export function dearnessAllowance(amount: number, daPercent: number): number {
  return Math.round((amount * daPercent) / 100);
}

export function computeGovernmentSalary(input: GovSalaryInput): GovSalaryResult {
  const basicPay = Math.max(0, input.basicPay);
  const da = dearnessAllowance(basicPay, input.daPercent);

  const hasHra = !input.governmentAccommodation && basicPay > 0;
  const overridden = input.hraPercentOverride !== null;
  const hraPercent = input.hraPercentOverride ?? hraPercentFor(input.cityClass, input.daPercent);
  const rateHra = Math.round((basicPay * hraPercent) / 100);
  const floor = overridden ? 0 : HRA_MINIMUM[input.cityClass];
  const hra = hasHra ? Math.max(rateHra, floor) : 0;

  const suggested =
    input.transport === "none"
      ? { amount: 0, confirmed: true }
      : suggestedTransportAllowance(input.level, basicPay, input.transport);
  const useOverride = input.transport !== "none" && input.transportOverride !== null;
  const transportBase = useOverride ? (input.transportOverride as number) : suggested.amount;
  const transportDa = dearnessAllowance(transportBase, input.daPercent);

  const gross = basicPay + da + hra + transportBase + transportDa + input.otherAllowances;

  const pensionBase = basicPay + da;
  const rates = {
    nps: { employee: NPS_EMPLOYEE_RATE, government: NPS_GOVERNMENT_RATE, pool: 0 },
    ups: { employee: UPS_EMPLOYEE_RATE, government: UPS_GOVERNMENT_RATE, pool: UPS_POOL_RATE_ESTIMATE },
    none: { employee: 0, government: 0, pool: 0 },
  }[input.pensionScheme];
  const employeePension = Math.round(pensionBase * rates.employee);
  const governmentPension = Math.round(pensionBase * rates.government);
  const poolContribution = Math.round(pensionBase * rates.pool);

  const cghs = input.cghsMember ? (input.cghsOverride ?? suggestedCghs(input.level)) : 0;
  const cgegis =
    input.cgegisGroup === "none" ? 0 : (input.cgegisOverride ?? CGEGIS_MONTHLY[input.cgegisGroup]);

  const annualGross = gross * 12;
  const taxablePerquisite = Math.max(0, governmentPension * 12 - EMPLOYER_RETIRAL_TAXFREE_CAP);

  const hraExemption =
    input.regime === "old" && hra > 0 && input.monthlyRent > 0
      ? computeHraExemption({
          basicAnnual: basicPay * 12,
          dearnessAllowanceAnnual: da * 12,
          hraReceivedAnnual: hra * 12,
          rentPaidAnnual: input.monthlyRent * 12,
          metroCity: input.rentInHalfSalaryCity,
        }).exemptionAnnual
      : 0;

  const liability = computeSalaryLiability({
    regime: input.regime,
    salaryIncome: annualGross + taxablePerquisite,
    section80CAmounts: input.section123Annual,
    otherOldRegimeDeductions:
      hraExemption +
      Math.min(employeePension * 12, NPS_OWN_DEDUCTION_CAP) +
      input.professionalTax * 12 +
      input.otherOldDeductionsAnnual,
  });

  const monthlyTax = liability.total / 12;
  const totalDeductions =
    employeePension + cghs + cgegis + input.professionalTax + input.otherDeductions + monthlyTax;
  const takeHome = gross - totalDeductions;

  return {
    basicPay,
    daPercent: input.daPercent,
    da,
    hraPercent,
    hra,
    hraAtMinimum: hasHra && hra > rateHra,
    transportBase,
    transportConfirmed: useOverride ? false : suggested.confirmed,
    transportDa,
    otherAllowances: input.otherAllowances,
    gross,
    employeePension,
    governmentPension,
    poolContribution,
    cghs,
    cgegis,
    professionalTax: input.professionalTax,
    otherDeductions: input.otherDeductions,
    monthlyTax,
    totalDeductions,
    takeHome,
    annual: {
      gross: annualGross,
      taxableIncome: liability.taxableIncome,
      tax: liability.total,
      takeHome: takeHome * 12,
      hraExemption,
      standardDeduction: liability.standardDeduction,
      taxablePerquisite,
    },
  };
}

export type ScenarioAssumptions = {
  /** Chosen by the user. No 8th CPC factor has been announced. */
  fitmentFactor: number;
  /** User's assumed DA on the hypothetical basic pay. */
  daPercent: number;
  /** User's assumed HRA rate; null applies the existing rate table at the assumed DA. */
  hraPercent: number | null;
};

export type ScenarioResult = {
  current: GovSalaryResult;
  hypothetical: GovSalaryResult;
};

/**
 * "What if basic pay were multiplied by my number?" Transport base, CGHS,
 * CGEGIS, professional tax, rent and today's tax slabs are carried over
 * unchanged. No matrix, effective date or arrears are modelled.
 */
export function computeHypotheticalScenario(
  input: GovSalaryInput,
  assumptions: ScenarioAssumptions
): ScenarioResult {
  const current = computeGovernmentSalary(input);
  const hypothetical = computeGovernmentSalary({
    ...input,
    basicPay: Math.round(input.basicPay * assumptions.fitmentFactor),
    daPercent: assumptions.daPercent,
    hraPercentOverride: assumptions.hraPercent ?? hraPercentFor(input.cityClass, assumptions.daPercent),
    transportOverride: current.transportBase,
    cghsOverride: current.cghs,
    cgegisOverride: current.cgegis,
  });
  return { current, hypothetical };
}
