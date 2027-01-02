/**
 * ESOP / RSU estimate: perquisite tax at exercise or vesting, then capital gains
 * on sale. Tax Year 2026–27 rates, resident individual under 60.
 *
 * Register: ESOP-TAXPOINT-2627, ESOP-FMV-*, CG-HOLDING-PERIOD, CG-LISTED-INDIA,
 * CG-UNLISTED-FOREIGN, TAX-SURCHARGE-*.
 *
 * Assumptions (not researched or not verified, and labelled in the UI):
 * - cost of a sold share = the FMV taxed at exercise / vesting;
 * - holding period starts on the exercise / vesting date (taken as allotment);
 * - no basic-exemption set-off against special-rate gains, no loss set-off;
 * - eligible start-up deferral, foreign tax credit and currency conversion are
 *   not computed.
 */

import { progressiveTax } from "@/lib/calculators/income-tax";
import { DEFAULT_TAX_SETTINGS } from "@/lib/config/tax-defaults";
import { isIsoDate } from "@/lib/financial/regulatory/form";
import { computeLiabilityOnTaxableIncome, computeSalaryLiability } from "@/lib/financial/tax/liability";
import { clampNonNegative } from "@/lib/validation/sanitize";
import type { TaxRegime } from "@/types/salary";

export const TAX_YEAR_START = "2026-04-01";
export const TAX_YEAR_END = "2027-03-31";
/** CG-LISTED-INDIA */
export const LISTED_STCG_RATE = 0.2;
export const LTCG_RATE = 0.125;
export const LISTED_LTCG_EXEMPTION = 125_000;
/** TAX-SURCHARGE-*-2627: cap on surcharge on ss.196/197/198 gains. */
export const CAPITAL_GAINS_SURCHARGE_CAP = 0.15;

export type Instrument = "esop" | "rsu";
export type ShareType = "listed-india" | "unlisted-india" | "foreign";

/** CG-HOLDING-PERIOD: long term when held for more than this many months. */
export const LONG_TERM_MONTHS: Record<ShareType, number> = {
  "listed-india": 12,
  "unlisted-india": 24,
  foreign: 24,
};

export type EquityInput = {
  instrument: Instrument;
  shareType: ShareType;
  /** Shares exercised (ESOP) or vested (RSU). */
  shares: number;
  /** Price paid per share; ignored for RSUs. */
  exercisePrice: number;
  /** Fair market value per share in rupees on the exercise / vesting date. */
  fmv: number;
  exerciseDate: string;
  /** Salary for the tax year without this ESOP / RSU. */
  salaryIncome: number;
  regime: TaxRegime;
  otherOldRegimeDeductions: number;
  sale: null | {
    shares: number;
    price: number;
    date: string;
    /** Other listed-equity long-term gains in the same tax year, which use up the exemption. */
    otherListedLtcg: number;
  };
};

export type Perquisite =
  | { status: "computed"; value: number; tax: number; cashNeeded: number }
  | { status: "unsupported"; value: number; reason: string };

export type SaleResult =
  | {
      status: "computed";
      longTerm: boolean;
      gain: number;
      exemptionUsed: number;
      taxableGain: number;
      method: "20%" | "12.5%" | "slab";
      tax: number;
      proceeds: number;
      futureRates: boolean;
    }
  | { status: "unsupported"; reason: string };

export type EquityResult =
  | { ok: false; errors: Record<string, string> }
  | { ok: true; exerciseCost: number; perquisite: Perquisite; sale: SaleResult | null };

/** Same day `months` later, clamped to the end of shorter months. */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

export function isLongTerm(acquired: string, sold: string, shareType: ShareType): boolean {
  return sold > addMonths(acquired, LONG_TERM_MONTHS[shareType]);
}

type SpecialRate = { tax: number } | { reason: string };

/**
 * Extra tax from a gain taxed at a special rate on top of `slabTaxable` income.
 * Returns a reason instead of a figure where reliefs interact in a way that has
 * not been verified.
 */
export function specialRateGainTax(
  regime: TaxRegime,
  slabTaxable: number,
  gain: number,
  ratedGain: number,
  rate: number
): SpecialRate {
  const fy = DEFAULT_TAX_SETTINGS.financialYear;
  const slabs = regime === "new" ? fy.newRegimeSlabs : fy.oldRegimeSlabs;
  const baseline = computeLiabilityOnTaxableIncome(regime, slabTaxable).total;
  const total = slabTaxable + gain;
  const slabTax = progressiveTax(slabTaxable, slabs);

  // The rebate never offsets tax on the gain (TAX-REBATE-NEW-2627).
  const rebateLimit = regime === "new" ? fy.rebate87ANewRegimeIncomeLimit : fy.rebate87AOldRegimeIncomeLimit;
  let rebate = 0;
  if (total <= rebateLimit) {
    rebate = regime === "new" ? slabTax : Math.min(fy.rebate87AOldRegimeMax, slabTax);
  } else if (regime === "new" && slabTax > total - rebateLimit) {
    return {
      reason:
        "Total income is just above ₹12 lakh, where rebate marginal relief interacts with capital gains. That interaction is not verified, so no figure is shown.",
    };
  }
  const slabAfterRebate = slabTax - rebate;
  const gainTax = ratedGain * rate;

  const allRate = total > 10_000_000 ? CAPITAL_GAINS_SURCHARGE_CAP : total > 5_000_000 ? 0.1 : 0;
  // The ₹2 crore and ₹5 crore tests leave these gains out (TAX-SURCHARGE-*-2627).
  const slabRate =
    regime === "old" && slabTaxable > 50_000_000 ? 0.37 : slabTaxable > 20_000_000 ? 0.25 : allRate;

  const thresholds = [
    { above: 5_000_000, income: total, below: 0, rate: 0.1, taxed: slabAfterRebate + gainTax },
    { above: 10_000_000, income: total, below: 0.1, rate: 0.15, taxed: slabAfterRebate + gainTax },
    { above: 20_000_000, income: slabTaxable, below: 0.15, rate: 0.25, taxed: slabAfterRebate },
    ...(regime === "old"
      ? [{ above: 50_000_000, income: slabTaxable, below: 0.25, rate: 0.37, taxed: slabAfterRebate }]
      : []),
  ];
  const crossed = thresholds.filter((t) => t.income > t.above).pop();
  if (crossed) {
    const excess = crossed.income - crossed.above;
    const jump = crossed.taxed * (crossed.rate - crossed.below);
    // Conservative test for "surcharge marginal relief might apply".
    if (jump > excess * (1 - 0.3 * (1 + crossed.below))) {
      return {
        reason:
          "Total income is just above a surcharge threshold, where marginal relief with capital gains is not verified. No figure is shown.",
      };
    }
  }

  const surcharge = slabAfterRebate * slabRate + gainTax * allRate;
  const withGain = (slabAfterRebate + gainTax + surcharge) * (1 + fy.cessRate);
  return { tax: withGain - baseline };
}

function validate(input: EquityInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!(input.shares > 0)) errors.shares = "Enter the number of shares exercised or vested.";
  if (!(input.fmv > 0)) errors.fmv = "Enter the fair market value per share.";
  if (input.exercisePrice < 0) errors.exercisePrice = "Exercise price cannot be negative.";
  if (input.salaryIncome < 0) errors.salary = "Salary cannot be negative.";
  if (!isIsoDate(input.exerciseDate)) errors.exerciseDate = "Enter the exercise or vesting date.";
  const sale = input.sale;
  if (sale) {
    if (!(sale.shares > 0)) errors.soldShares = "Enter the number of shares sold.";
    else if (sale.shares > input.shares) errors.soldShares = "You cannot sell more shares than you hold here.";
    if (sale.price < 0) errors.salePrice = "Sale price cannot be negative.";
    if (!isIsoDate(sale.date)) errors.saleDate = "Enter the sale date.";
    else if (sale.date < input.exerciseDate) errors.saleDate = "The sale cannot be before exercise or vesting.";
  }
  return errors;
}

export function computeEquity(input: EquityInput): EquityResult {
  const errors = validate(input);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const price = input.instrument === "rsu" ? 0 : input.exercisePrice;
  const exerciseCost = price * input.shares;
  const value = Math.max(0, input.fmv - price) * input.shares;
  const salary = clampNonNegative(input.salaryIncome);
  const taxOn = (salaryIncome: number, otherIncome = 0) =>
    computeSalaryLiability({
      regime: input.regime,
      salaryIncome,
      otherIncome,
      otherOldRegimeDeductions: input.otherOldRegimeDeductions,
    });

  const exercisedThisYear = input.exerciseDate >= TAX_YEAR_START && input.exerciseDate <= TAX_YEAR_END;
  let perquisite: Perquisite;
  if (exercisedThisYear) {
    const tax = taxOn(salary + value).total - taxOn(salary).total;
    perquisite = { status: "computed", value, tax, cashNeeded: exerciseCost + tax };
  } else {
    perquisite = {
      status: "unsupported",
      value,
      reason:
        "Only exercise or vesting between 1 April 2026 and 31 March 2027 is taxed here. Other years have different or not yet known rules. Check your salary TDS certificate for the perquisite already taxed.",
    };
  }

  if (!input.sale) return { ok: true, exerciseCost, perquisite, sale: null };
  const sold = input.sale;
  if (sold.date < TAX_YEAR_START) {
    return {
      ok: true,
      exerciseCost,
      perquisite,
      sale: { status: "unsupported", reason: "Sales before 1 April 2026 fall under the earlier Act and are not covered." },
    };
  }

  const longTerm = isLongTerm(input.exerciseDate, sold.date, input.shareType);
  const gain = (sold.price - input.fmv) * sold.shares;
  const listed = input.shareType === "listed-india";
  const exemption =
    listed && longTerm ? Math.max(0, LISTED_LTCG_EXEMPTION - clampNonNegative(sold.otherListedLtcg)) : 0;
  const positive = Math.max(0, gain);
  const exemptionUsed = Math.min(exemption, positive);
  const taxableGain = positive - exemptionUsed;
  const method = longTerm ? "12.5%" : listed ? "20%" : "slab";
  const futureRates = sold.date > TAX_YEAR_END;

  // The perquisite is part of the same year's income only if both happen in this tax year.
  const salaryInSaleYear = exercisedThisYear && !futureRates ? salary + value : salary;

  let tax = 0;
  if (positive > 0) {
    if (method === "slab") {
      tax = taxOn(salaryInSaleYear, positive).total - taxOn(salaryInSaleYear).total;
    } else {
      const special = specialRateGainTax(
        input.regime,
        taxOn(salaryInSaleYear).taxableIncome,
        positive,
        taxableGain,
        longTerm ? LTCG_RATE : LISTED_STCG_RATE
      );
      if ("reason" in special) {
        return { ok: true, exerciseCost, perquisite, sale: { status: "unsupported", reason: special.reason } };
      }
      tax = special.tax;
    }
  }

  return {
    ok: true,
    exerciseCost,
    perquisite,
    sale: {
      status: "computed",
      longTerm,
      gain,
      exemptionUsed,
      taxableGain,
      method,
      tax,
      proceeds: sold.price * sold.shares,
      futureRates,
    },
  };
}

/** Illustrative grant for “Load example” and the page text. */
export const EQUITY_EXAMPLE: EquityInput = {
  instrument: "esop",
  shareType: "listed-india",
  shares: 1_000,
  exercisePrice: 100,
  fmv: 500,
  exerciseDate: "2026-07-01",
  salaryIncome: 2_075_000,
  regime: "new",
  otherOldRegimeDeductions: 0,
  sale: { shares: 1_000, price: 800, date: "2027-08-02", otherListedLtcg: 0 },
};
