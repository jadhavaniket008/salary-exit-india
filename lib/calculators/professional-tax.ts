/**
 * Salaried professional tax for states whose current schedules were verified
 * from official sources. Estimates only — payroll may differ for exemptions,
 * mid-year joining, or local-body rules.
 */

import {
  PROFESSIONAL_TAX_ANNUAL_CAP,
  type ProfessionalTaxGender,
  type ProfessionalTaxStateCode,
} from "@/lib/config/professional-tax";
import { clampNonNegative } from "@/lib/validation/sanitize";

export type ProfessionalTaxInput = {
  state: ProfessionalTaxStateCode;
  /** Monthly salary or wages used for the state slab. */
  monthlySalary: number;
  gender?: ProfessionalTaxGender;
  /**
   * ISO date used to choose the West Bengal schedule.
   * Default 2027-01-01 (current preview date). Months before 2026-10-01
   * in West Bengal are not auto-computed.
   */
  asOf?: string;
};

export type ProfessionalTaxResult =
  | {
      status: "ok";
      monthly: number;
      annual: number;
      warnings: string[];
    }
  | {
      status: "unmodelled";
      message: string;
      warnings: string[];
    };

const WB_NEW_SCHEDULE_FROM = "2026-10-01";

function capAnnual(amount: number): number {
  return Math.min(PROFESSIONAL_TAX_ANNUAL_CAP, Math.max(0, amount));
}

function maharashtraMonthly(salary: number, gender: ProfessionalTaxGender, february: boolean): { amount: number; warning?: string } {
  if (gender === "female") {
    if (salary <= 25_000) return { amount: 0 };
    return { amount: february ? 300 : 200 };
  }
  if (gender === "unspecified") {
    // Use the male schedule (starts earlier) and disclose that women have a higher exemption.
    const male = maharashtraMonthly(salary, "male", february);
    return {
      amount: male.amount,
      warning:
        "Maharashtra professional tax differs for women (nil up to ₹25,000 a month). This estimate uses the men's schedule because gender was not specified.",
    };
  }
  if (salary <= 7_500) return { amount: 0 };
  if (salary <= 10_000) return { amount: 175 };
  return { amount: february ? 300 : 200 };
}

function karnatakaMonthly(salary: number, february: boolean): number {
  if (salary < 25_000) return 0;
  return february ? 300 : 200;
}

function westBengalMonthlyFromOctober2026(salary: number): number {
  if (salary <= 20_000) return 0;
  if (salary <= 30_000) return 100;
  if (salary <= 50_000) return 140;
  if (salary <= 100_000) return 170;
  return 208;
}

function telanganaMonthly(salary: number): number {
  if (salary <= 15_000) return 0;
  if (salary <= 20_000) return 150;
  return 200;
}

/** Chennai half-yearly tax on half-yearly gross income. */
export function chennaiHalfYearlyProfessionalTax(halfYearlyGross: number): number {
  const income = clampNonNegative(halfYearlyGross);
  if (income <= 21_000) return 0;
  if (income <= 30_000) return 180;
  if (income <= 45_000) return 425;
  if (income <= 60_000) return 930;
  if (income <= 75_000) return 1_025;
  return 1_250;
}

function annualFromEqualMonths(monthlyFn: (february: boolean) => number): number {
  let total = 0;
  for (let month = 1; month <= 12; month++) {
    total += monthlyFn(month === 2);
  }
  return capAnnual(total);
}

export function computeProfessionalTax(input: ProfessionalTaxInput): ProfessionalTaxResult {
  const salary = clampNonNegative(input.monthlySalary);
  const gender = input.gender ?? "unspecified";
  const asOf = input.asOf ?? "2027-01-01";
  const warnings: string[] = [
    "Professional tax is state-specific. This is an estimate from the published salaried schedule, not a payroll computation.",
  ];

  if (input.state === "OTHER") {
    return {
      status: "unmodelled",
      message: "This state is not in the verified schedule list. Enter the professional tax from your payslip.",
      warnings,
    };
  }

  if (input.state === "HR") {
    return { status: "ok", monthly: 0, annual: 0, warnings: [...warnings, "Haryana does not levy professional tax."] };
  }

  if (input.state === "MH") {
    const sample = maharashtraMonthly(salary, gender, false);
    if (sample.warning) warnings.push(sample.warning);
    const annual = annualFromEqualMonths((february) => maharashtraMonthly(salary, gender, february).amount);
    return { status: "ok", monthly: sample.amount, annual, warnings };
  }

  if (input.state === "KA") {
    const monthly = karnatakaMonthly(salary, false);
    const annual = annualFromEqualMonths((february) => karnatakaMonthly(salary, february));
    return { status: "ok", monthly, annual, warnings };
  }

  if (input.state === "TG") {
    const monthly = telanganaMonthly(salary);
    return { status: "ok", monthly, annual: capAnnual(monthly * 12), warnings };
  }

  if (input.state === "TN-CHN") {
    const half = chennaiHalfYearlyProfessionalTax(salary * 6);
    warnings.push(
      "Chennai professional tax is levied half-yearly on half-yearly gross income. This estimate assumes even pay across the half-year and uses the Greater Chennai Corporation schedule only."
    );
    return { status: "ok", monthly: half / 6, annual: capAnnual(half * 2), warnings };
  }

  // West Bengal
  if (asOf < WB_NEW_SCHEDULE_FROM) {
    return {
      status: "unmodelled",
      message:
        "West Bengal professional tax before 1 October 2026 used a previous schedule that is not auto-computed here. Enter the amount from your payslip.",
      warnings,
    };
  }
  const monthly = westBengalMonthlyFromOctober2026(salary);
  warnings.push(
    "West Bengal salaried professional tax changed on 1 October 2026. The annual figure here applies the post-October monthly schedule to 12 equal months. For Tax Year 2026-27, April–September used the previous schedule — use payslip totals for those months."
  );
  return { status: "ok", monthly, annual: capAnnual(monthly * 12), warnings };
}
