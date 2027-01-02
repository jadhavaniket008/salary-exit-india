/**
 * Compare lawful, employer-permitted salary structures at the same employer cost.
 * Annual figures. Basic + DA and statutory PF are never changed.
 *
 * Levers: regime choice (s.202), employer NPS (s.124, TAX-DED-124-2627), HRA
 * (TAX-HRA-2627) and LTC (TAX-LTA-2627). HRA, LTC and the listed deductions
 * apply in the old regime only. Resident individual under 60.
 */

import { computeHraExemption } from "@/lib/calculators/hra";
import { computeSalaryLiability } from "@/lib/financial/tax/liability";
import { employeePf, type PfMode } from "@/lib/financial/salary/package";
import { clampNonNegative } from "@/lib/validation/sanitize";
import type { TaxRegime } from "@/types/salary";

/** TAX-DED-124-2627: share of salary deductible for employer NPS. */
export const NPS_CAP = { newRegime: 0.14, oldGovernment: 0.14, oldOther: 0.1 } as const;
/** TAX-PERQ-RETIRAL-2627 */
export const RETIRAL_PERQUISITE_THRESHOLD = 750_000;
/** TAX-DED-124-2627 (own additional contribution), TAX-HP-INTEREST-2627, TAX-DED-126-2627 */
export const OWN_NPS_CAP = 50_000;
export const HOME_INTEREST_CAP = 200_000;
export const HEALTH_CAP = 25_000;
export const HEALTH_CAP_SENIOR_PARENT = 50_000;

/** TAX-HRA-2627: the eight cities where the 50% limit applies. */
export const HRA_50_PERCENT_CITIES =
  "Mumbai, Kolkata, Delhi, Chennai, Hyderabad, Pune, Ahmedabad or Bengaluru";

export type StructureInput = {
  /** Annual fixed cash salary before tax, including all allowances. */
  grossAnnual: number;
  basicDaAnnual: number;
  hraAnnual: number;
  ltcAnnual: number;
  rentAnnual: number;
  higherHraCity: boolean;
  /** Actual eligible fare for a real journey this year. */
  ltcFare: number;
  /** A journey is still available in the 2026–2029 block. */
  ltcJourneyAvailable: boolean;
  pfMode: Exclude<PfMode, "custom">;
  currentRegime: TaxRegime;
  /** Employer NPS as a percentage of Basic + DA. */
  npsPercent: number;
  governmentEmployer: boolean;
  professionalTaxAnnual: number;
  other123: number;
  healthSelf: number;
  healthParents: number;
  parentIsSenior: boolean;
  ownNps: number;
  homeLoanInterest: number;
};

export type StructureId = "new-now" | "new-nps" | "old-now" | "old-arranged" | "old-arranged-nps";

export type Structure = {
  id: StructureId;
  regime: TaxRegime;
  hra: number;
  ltc: number;
  employerNps: number;
  /** True when the special allowance was too small for the requested NPS. */
  npsLimited: boolean;
  hraExemption: number;
  ltcExemption: number;
  taxablePerquisite: number;
  annualTax: number;
  monthlyTakeHome: number;
  /** Employee PF + employer PF + employer NPS. */
  retirementSavings: number;
};

/** HRA above which no further exemption arises for this rent and Basic. */
export function usefulHra(input: Pick<StructureInput, "basicDaAnnual" | "rentAnnual" | "higherHraCity">): number {
  const basic = clampNonNegative(input.basicDaAnnual);
  return computeHraExemption({
    basicAnnual: basic,
    dearnessAllowanceAnnual: 0,
    hraReceivedAnnual: Number.MAX_SAFE_INTEGER,
    rentPaidAnnual: input.rentAnnual,
    metroCity: input.higherHraCity,
  }).exemptionAnnual;
}

export function evaluateStructures(input: StructureInput): Structure[] {
  const n = clampNonNegative;
  const gross = n(input.grossAnnual);
  const basic = Math.min(n(input.basicDaAnnual), gross);
  const hraNow = Math.min(n(input.hraAnnual), gross - basic);
  const ltcNow = Math.min(n(input.ltcAnnual), gross - basic - hraNow);
  const pf = employeePf(basic, input.pfMode).monthly * 12;
  const employerPf = pf;
  const pt = gross > 0 ? n(input.professionalTaxAnnual) : 0;

  // Allowances can only be re-labelled out of the remaining special allowance.
  const special = gross - basic - hraNow - ltcNow;
  const hraRaise = Math.min(Math.max(0, usefulHra({ ...input, basicDaAnnual: basic }) - hraNow), special);
  const ltcWanted = input.ltcJourneyAvailable ? Math.max(0, n(input.ltcFare) - ltcNow) : 0;
  const ltcRaise = Math.min(ltcWanted, special - hraRaise);
  const npsWanted = basic * (Math.min(14, n(input.npsPercent)) / 100);

  const healthParentsCap = input.parentIsSenior ? HEALTH_CAP_SENIOR_PARENT : HEALTH_CAP;
  const ownDeductions =
    pt +
    Math.min(n(input.healthSelf), HEALTH_CAP) +
    Math.min(n(input.healthParents), healthParentsCap) +
    Math.min(n(input.ownNps), OWN_NPS_CAP) +
    Math.min(n(input.homeLoanInterest), HOME_INTEREST_CAP);

  const build = (id: StructureId, regime: TaxRegime, arranged: boolean, withNps: boolean): Structure => {
    const hra = hraNow + (arranged ? hraRaise : 0);
    const ltc = ltcNow + (arranged ? ltcRaise : 0);
    const remaining = gross - basic - hra - ltc;
    const employerNps = withNps ? Math.min(npsWanted, remaining) : 0;
    const cash = gross - employerNps;
    const taxablePerquisite = Math.max(0, employerPf + employerNps - RETIRAL_PERQUISITE_THRESHOLD);
    const npsCap =
      regime === "new" ? NPS_CAP.newRegime : input.governmentEmployer ? NPS_CAP.oldGovernment : NPS_CAP.oldOther;
    const npsDeduction = Math.min(employerNps, basic * npsCap);

    const hraExemption =
      regime === "old"
        ? computeHraExemption({
            basicAnnual: basic,
            dearnessAllowanceAnnual: 0,
            hraReceivedAnnual: hra,
            rentPaidAnnual: input.rentAnnual,
            metroCity: input.higherHraCity,
          }).exemptionAnnual
        : 0;
    const ltcExemption = regime === "old" && input.ltcJourneyAvailable ? Math.min(ltc, n(input.ltcFare)) : 0;

    // Employer NPS is salary; the s.124 deduction applies in both regimes.
    const salaryAfterNps = cash + employerNps - npsDeduction + taxablePerquisite;
    const annualTax = computeSalaryLiability({
      regime,
      salaryIncome: salaryAfterNps,
      section80CAmounts: pf + n(input.other123),
      otherOldRegimeDeductions: ownDeductions + hraExemption + ltcExemption,
    }).total;

    return {
      id,
      regime,
      hra,
      ltc,
      employerNps,
      npsLimited: withNps && employerNps < npsWanted - 0.01,
      hraExemption,
      ltcExemption,
      taxablePerquisite,
      annualTax,
      monthlyTakeHome: (cash - pf - pt - annualTax) / 12,
      retirementSavings: pf + employerPf + employerNps,
    };
  };

  return [
    build("new-now", "new", false, false),
    build("new-nps", "new", false, true),
    build("old-now", "old", false, false),
    build("old-arranged", "old", true, false),
    build("old-arranged-nps", "old", true, true),
  ];
}

/** Illustrative inputs for “Load example” and the page text. */
export const STRUCTURE_EXAMPLE: StructureInput = {
  grossAnnual: 2_400_000,
  basicDaAnnual: 960_000,
  hraAnnual: 480_000,
  ltcAnnual: 0,
  rentAnnual: 360_000,
  higherHraCity: true,
  ltcFare: 0,
  ltcJourneyAvailable: true,
  pfMode: "statutory-ceiling",
  currentRegime: "new",
  npsPercent: 14,
  governmentEmployer: false,
  professionalTaxAnnual: 0,
  other123: 0,
  healthSelf: 0,
  healthParents: 0,
  parentIsSenior: false,
  ownNps: 0,
  homeLoanInterest: 0,
};
