/**
 * Unified Pension Scheme assured payout (UPS-CG-2627), per DFS notification
 * F. No. FX-1/3/2024-PR dated 24 January 2025, read on 31 December 2026:
 * https://pfrda.org.in/documents/33652/170175/Gazette_Notification+on+UPS.pdf
 *
 * Amounts are before Dearness Relief. Not modelled: FR 56(j) retirement, past
 * retirees, disciplinary cases, the value of either corpus, and the NPS annuity.
 */

/** Full payout after 25 years (300 months): 50% of 12-month average basic pay. */
const FULL_RATE = 0.5;
const FULL_MONTHS = 300;
const MIN_MONTHS = 120;
export const UPS_MINIMUM_PAYOUT = 10_000;
const FAMILY_SHARE = 0.6;

export type UpsExit = "superannuation" | "voluntary" | "resignation";

export type UpsInput = {
  /** Average basic pay (including NPA) of the 12 months before superannuation. */
  averageBasicPay: number;
  qualifyingMonths: number;
  exit: UpsExit;
  /** Value moved to the pool corpus as a per cent of the benchmark corpus. */
  benchmarkCorpusPercent: number;
  /** Basic pay and DA rate on the retirement date, for the lump sum. */
  finalBasicPay: number;
  finalDaPercent: number;
};

export type UpsResult =
  | { eligible: false; reason: string }
  | {
      eligible: true;
      /** 50% × average basic × months/300, before the minimum and corpus ratio. */
      formulaPayout: number;
      minimumApplied: boolean;
      corpusRatio: number;
      monthlyPayout: number;
      familyPayout: number;
      lumpSum: number;
      completedSixMonths: number;
      startsAtSuperannuationDate: boolean;
    };

export function computeUpsPayout(input: UpsInput): UpsResult {
  const months = Math.floor(Math.max(0, input.qualifyingMonths));
  if (input.exit === "resignation") {
    return { eligible: false, reason: "No assured payout on resignation, removal or dismissal." };
  }
  if (input.exit === "voluntary" && months < FULL_MONTHS) {
    return {
      eligible: false,
      reason: "Voluntary retirement needs at least 25 years of qualifying service for an assured payout.",
    };
  }
  if (months < MIN_MONTHS) {
    return { eligible: false, reason: "At least 10 years of qualifying service are needed for an assured payout." };
  }

  const formulaPayout =
    (FULL_RATE * Math.max(0, input.averageBasicPay) * Math.min(months, FULL_MONTHS)) / FULL_MONTHS;
  const corpusRatio = Math.min(1, Math.max(0, input.benchmarkCorpusPercent) / 100);
  // Official illustration 3(a): the minimum is applied first, then the corpus ratio.
  const monthlyPayout = Math.max(formulaPayout, UPS_MINIMUM_PAYOUT) * corpusRatio;

  const completedSixMonths = Math.floor(months / 6);
  const emoluments =
    input.finalBasicPay + Math.round((input.finalBasicPay * input.finalDaPercent) / 100);

  return {
    eligible: true,
    formulaPayout,
    minimumApplied: formulaPayout < UPS_MINIMUM_PAYOUT,
    corpusRatio,
    monthlyPayout,
    familyPayout: monthlyPayout * FAMILY_SHARE,
    lumpSum: (emoluments / 10) * completedSixMonths,
    completedSixMonths,
    startsAtSuperannuationDate: input.exit === "voluntary",
  };
}
