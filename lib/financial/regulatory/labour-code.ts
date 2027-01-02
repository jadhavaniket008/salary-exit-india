/**
 * Labour Code wage definition simulator (monthly figures).
 *
 * Wages = remuneration that is not on the exclusion list, plus whatever part of
 * the excluded items (a)–(i) exceeds 50% of all remuneration. The rule limits
 * exclusions; it does not require Basic to be 50% of CTC.
 *
 * Gratuity on the code wage follows from the Code on Social Security. PF on the
 * code wage is a scenario only: no EPFO circular applying the add-back to PF was
 * found (LAB-PF-WAGE-PRACTICE).
 *
 * Not modelled: remuneration in kind (15% limit), house accommodation value,
 * award or settlement sums, variable pay, performance incentives, ESOPs and
 * reimbursements (the December 2025 FAQ says these are not wages), EDLI and
 * EPF administration charges.
 */

import { computeGratuity } from "@/lib/calculators/gratuity";
import { computeEmployeePfMonthly } from "@/lib/calculators/pf";
import { DEFAULT_PF_ASSUMPTIONS } from "@/lib/config/pf";
import { evaluatePackage, GRATUITY_ACCRUAL_RATE } from "@/lib/financial/salary/package";
import { clampNonNegative } from "@/lib/validation/sanitize";
import type { TaxRegime } from "@/types/salary";

/** LAB-WAGE-2Y: exclusions above this share of all remuneration are added back. */
export const EXCLUSION_CAP_SHARE = 0.5;
/** LAB-GRAT-CAP: statutory maximum; a contract may give more. */
export const GRATUITY_STATUTORY_CAP = 2_000_000;
/** LAB-GRAT-ELIGIBILITY */
export const GRATUITY_MIN_YEARS = 5;
/** LAB-GRAT-FTE-1Y (FAQ guidance) */
export const GRATUITY_MIN_YEARS_FIXED_TERM = 1;

/**
 * LAB-WAGE-FAQ-2627 conflict. "include" follows the 30 December 2025 FAQ example,
 * "exclude" follows the 16 March 2026 FAQ.
 */
export type GratuityInTotal = "include" | "exclude";

export type WageParts = {
  basicDa: number;
  hra: number;
  conveyance: number;
  specialExpense: number;
  otherAllowances: number;
  statutoryBonus: number;
  overtime: number;
  commission: number;
};

export type LabourCodeInput = WageParts & {
  /** Null estimates 12% of the PF wage used today. */
  employerPf: number | null;
  /** Null estimates 15/26 of a month's Basic + DA a year, spread monthly. */
  gratuityProvision: number | null;
  gratuityInTotal: GratuityInTotal;
  /** True when PF is already paid on wages above the ceiling. */
  pfOnFullWage: boolean;
  yearsOfService: number;
  fixedTerm: boolean;
  /** Who pays for higher PF and gratuity provision. */
  costMode: "ctc-fixed" | "employer-pays";
  regime: TaxRegime;
  professionalTaxAnnual: number;
  otherOldRegimeDeductions: number;
};

export type WageTest = {
  wagesBeforeAddBack: number;
  excluded: number;
  totalRemuneration: number;
  exclusionLimit: number;
  addBack: number;
  wages: number;
};

export function wageTest(
  parts: WageParts,
  employerPf: number,
  gratuityProvision: number,
  gratuityInTotal: GratuityInTotal
): WageTest {
  const n = clampNonNegative;
  const wagesBeforeAddBack = n(parts.basicDa) + n(parts.otherAllowances);
  // Items (a)–(i) of the exclusion list.
  const excluded =
    n(parts.hra) +
    n(parts.conveyance) +
    n(parts.specialExpense) +
    n(parts.statutoryBonus) +
    n(parts.overtime) +
    n(parts.commission) +
    n(employerPf);
  // Gratuity is item (j): never wages and never part of the add-back.
  const totalRemuneration =
    wagesBeforeAddBack + excluded + (gratuityInTotal === "include" ? n(gratuityProvision) : 0);
  const exclusionLimit = totalRemuneration * EXCLUSION_CAP_SHARE;
  const addBack = Math.max(0, excluded - exclusionLimit);
  return {
    wagesBeforeAddBack,
    excluded,
    totalRemuneration,
    exclusionLimit,
    addBack,
    wages: wagesBeforeAddBack + addBack,
  };
}

export type ServiceGratuity = {
  eligible: boolean;
  countedYears: number;
  amount: number;
  cappedAt20Lakh: boolean;
};

export function gratuityForService(monthlyWage: number, years: number, fixedTerm: boolean): ServiceGratuity {
  const served = clampNonNegative(years);
  const eligible = served >= (fixedTerm ? GRATUITY_MIN_YEARS_FIXED_TERM : GRATUITY_MIN_YEARS);
  // Fixed-term: pro rata (the law does not define rounding, so the exact figure is used).
  // Otherwise completed years, with a part over six months counting as a year.
  const whole = Math.floor(served);
  const countedYears = fixedTerm ? served : whole + (served - whole > 0.5 ? 1 : 0);
  if (!eligible) return { eligible, countedYears: 0, amount: 0, cappedAt20Lakh: false };
  // computeGratuity rounds part-years, so pro-rata fixed-term service is applied per year.
  const perYear = computeGratuity({
    lastDrawnMonthlySalary: monthlyWage,
    yearsOfService: 1,
    coveredUnderGratuityAct: true,
  }).gratuityAmount;
  const raw = perYear * countedYears;
  return {
    eligible,
    countedYears,
    amount: Math.min(raw, GRATUITY_STATUTORY_CAP),
    cappedAt20Lakh: raw > GRATUITY_STATUTORY_CAP,
  };
}

export type LabourScenarioId = "today" | "code-gratuity" | "code-gratuity-pf";

export type LabourScenario = {
  id: LabourScenarioId;
  pfWage: number;
  gratuityWage: number;
  cashGross: number;
  employeePf: number;
  employerPf: number;
  gratuityProvision: number;
  gratuityPerYear: number;
  gratuityAtService: ServiceGratuity;
  monthlyTax: number;
  monthlyTakeHome: number;
  monthlyEmployerCost: number;
};

export type LabourCodeResult = {
  cashGross: number;
  employerPfInTest: number;
  gratuityProvisionInTest: number;
  test: WageTest;
  /** The same salary under the other FAQ reading. */
  otherReading: WageTest;
  scenarios: LabourScenario[];
};

export function simulateLabourCode(input: LabourCodeInput): LabourCodeResult {
  const n = clampNonNegative;
  const assumptions = { ...DEFAULT_PF_ASSUMPTIONS, applyStatutoryWageCeiling: !input.pfOnFullWage };
  const basicDa = n(input.basicDa);
  const basePf = computeEmployeePfMonthly(basicDa, assumptions);
  const baseProvision = basicDa * GRATUITY_ACCRUAL_RATE;
  const employerPfInTest = input.employerPf === null ? basePf : n(input.employerPf);
  const gratuityProvisionInTest = input.gratuityProvision === null ? baseProvision : n(input.gratuityProvision);

  const test = wageTest(input, employerPfInTest, gratuityProvisionInTest, input.gratuityInTotal);
  const otherReading = wageTest(
    input,
    employerPfInTest,
    gratuityProvisionInTest,
    input.gratuityInTotal === "include" ? "exclude" : "include"
  );

  const cashGross =
    basicDa +
    n(input.hra) +
    n(input.conveyance) +
    n(input.specialExpense) +
    n(input.otherAllowances) +
    n(input.statutoryBonus) +
    n(input.overtime) +
    n(input.commission);
  const professionalTax = cashGross > 0 ? n(input.professionalTaxAnnual) : 0;

  const scenario = (id: LabourScenarioId, gratuityWage: number, pfWage: number): LabourScenario => {
    const pf = computeEmployeePfMonthly(pfWage, assumptions);
    const provision = gratuityWage * GRATUITY_ACCRUAL_RATE;
    const extraCost = pf - basePf + (provision - baseProvision);
    const gross = input.costMode === "ctc-fixed" ? Math.max(0, cashGross - extraCost) : cashGross;
    const pay = evaluatePackage(
      {
        fixedGross: gross * 12,
        variableTarget: 0,
        basic: pfWage * 12,
        pfMode: input.pfOnFullWage ? "full-basic" : "statutory-ceiling",
        regime: input.regime,
        professionalTax,
        otherOldRegimeDeductions: n(input.otherOldRegimeDeductions),
      },
      0
    );
    return {
      id,
      pfWage,
      gratuityWage,
      cashGross: gross,
      employeePf: pf,
      employerPf: pf,
      gratuityProvision: provision,
      gratuityPerYear: gratuityForService(gratuityWage, GRATUITY_MIN_YEARS, false).amount / GRATUITY_MIN_YEARS,
      gratuityAtService: gratuityForService(gratuityWage, input.yearsOfService, input.fixedTerm),
      monthlyTax: pay.monthlyTax,
      monthlyTakeHome: pay.monthlyTakeHome,
      monthlyEmployerCost: gross + pf + provision,
    };
  };

  return {
    cashGross,
    employerPfInTest,
    gratuityProvisionInTest,
    test,
    otherReading,
    scenarios: [
      scenario("today", basicDa, basicDa),
      scenario("code-gratuity", test.wages, basicDa),
      scenario("code-gratuity-pf", test.wages, test.wages),
    ],
  };
}

/** Illustrative salary used by the page example and the “Load example” button. */
export const LABOUR_CODE_EXAMPLE: LabourCodeInput = {
  basicDa: 20_000,
  hra: 20_000,
  conveyance: 8_000,
  specialExpense: 0,
  otherAllowances: 0,
  statutoryBonus: 0,
  overtime: 0,
  commission: 0,
  employerPf: null,
  gratuityProvision: null,
  gratuityInTotal: "exclude",
  pfOnFullWage: false,
  yearsOfService: 6,
  fixedTerm: false,
  costMode: "ctc-fixed",
  regime: "new",
  professionalTaxAnnual: 2_400,
  otherOldRegimeDeductions: 0,
};
