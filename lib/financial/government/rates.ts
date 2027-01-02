/**
 * Central Government allowance and contribution rates. Rule IDs refer to
 * docs/salaryexit-v2/04-financial-source-register.md (verified 31 December 2026).
 * Anything marked SECONDARY-ONLY is shown as unconfirmed and can be overridden.
 */

import type { PayLevel } from "./pay-matrix";

export type CityClass = "X" | "Y" | "Z";
export type CgegisGroup = "A" | "B" | "C" | "D";
export type TransportPlace = "listed" | "other";

/** DA-2026-07 (current) and DA-2026-01 (superseded), per cent of basic pay. VERIFIED-OFFICIAL. */
export const DA_RATES = {
  "2026-07": { percent: 63, label: "63% from 1 July 2026 (current)" },
  "2026-01": { percent: 60, label: "60% from 1 January to 30 June 2026 (superseded)" },
} as const;

export const CURRENT_DA_PERCENT = DA_RATES["2026-07"].percent;

/** HRA-CG-2627: VERIFIED-OFFICIAL. Minimums in rupees per month. */
export const HRA_MINIMUM: Record<CityClass, number> = { X: 5_400, Y: 3_600, Z: 1_800 };

/** HRA-CG-2627: rate depends on DA — base 24/16/8, 27/18/9 above 25% DA, 30/20/10 above 50% DA. */
export function hraPercentFor(cityClass: CityClass, daPercent: number): number {
  const rates =
    daPercent > 50 ? { X: 30, Y: 20, Z: 10 } : daPercent > 25 ? { X: 27, Y: 18, Z: 9 } : { X: 24, Y: 16, Z: 8 };
  return rates[cityClass];
}

/** HRA-CG-2627: class X urban agglomerations (2017 annexure; later changes not checked). */
export const HRA_X_CITIES = [
  "Hyderabad", "Delhi", "Ahmedabad", "Bengaluru", "Greater Mumbai", "Pune", "Chennai", "Kolkata",
] as const;

/** TA-CG-RATES: SECONDARY-ONLY list of cities with the higher transport allowance. */
export const TA_LISTED_CITIES = [
  "Hyderabad", "Patna", "Delhi", "Ahmedabad", "Surat", "Bengaluru", "Kochi", "Kozhikode", "Indore",
  "Greater Mumbai", "Nagpur", "Pune", "Jaipur", "Chennai", "Coimbatore", "Ghaziabad", "Kanpur",
  "Lucknow", "Kolkata",
] as const;

/** TA-CG-L12-24200: Levels 1–2 drawing at least this basic pay get the higher rate. */
export const TA_L12_THRESHOLD = 24_200;

/**
 * Monthly transport allowance before DA. The main table (TA-CG-RATES) is
 * SECONDARY-ONLY; the Levels 1–2 upgrade (TA-CG-L12-24200) is VERIFIED-OFFICIAL.
 */
export function suggestedTransportAllowance(
  level: PayLevel,
  basicPay: number,
  place: TransportPlace
): { amount: number; confirmed: boolean } {
  const listed = place === "listed";
  if (level === "1" || level === "2") {
    if (basicPay >= TA_L12_THRESHOLD) return { amount: listed ? 3_600 : 1_800, confirmed: true };
    return { amount: listed ? 1_350 : 900, confirmed: false };
  }
  if (["3", "4", "5", "6", "7", "8"].includes(level)) return { amount: listed ? 3_600 : 1_800, confirmed: false };
  return { amount: listed ? 7_200 : 3_600, confirmed: false };
}

/** CGHS-SUBSCRIPTION: SECONDARY-ONLY monthly subscription by pay level. */
export function suggestedCghs(level: PayLevel): number {
  if (["1", "2", "3", "4", "5"].includes(level)) return 250;
  if (level === "6") return 450;
  if (["7", "8", "9", "10", "11"].includes(level)) return 650;
  return 1_000;
}

/** CGEGIS-SUBSCRIPTION: monthly rates from 1 January 1990 (VERIFIED-OFFICIAL as 1990 rates). */
export const CGEGIS_MONTHLY: Record<CgegisGroup, number> = { A: 120, B: 60, C: 30, D: 15 };

/** CGEGIS-CONTINUATION: SECONDARY-ONLY pay-level to group mapping. */
export function suggestedCgegisGroup(level: PayLevel): CgegisGroup {
  if (["1", "2", "3", "4", "5"].includes(level)) return "C";
  if (["6", "7", "8", "9"].includes(level)) return "B";
  return "A";
}

/** NPS-CG-2627 (VERIFIED-OFFICIAL): employee 10%, Government 14% of basic + DA. */
export const NPS_EMPLOYEE_RATE = 0.1;
export const NPS_GOVERNMENT_RATE = 0.14;

/**
 * UPS-CG-2627 (VERIFIED-OFFICIAL): employee 10% and matching 10% to the individual
 * corpus, plus an estimated 8.5% to a pool corpus (not deducted from pay).
 */
export const UPS_EMPLOYEE_RATE = 0.1;
export const UPS_GOVERNMENT_RATE = 0.1;
export const UPS_POOL_RATE_ESTIMATE = 0.085;

/** TAX-DED-124-2627: own additional NPS contribution deductible in the old regime. */
export const NPS_OWN_DEDUCTION_CAP = 50_000;

/** TAX-PERQ-RETIRAL-2627: employer retirement contributions above this are taxable. */
export const EMPLOYER_RETIRAL_TAXFREE_CAP = 750_000;
