/**
 * Surcharge on income tax for a resident individual, with marginal relief.
 * Special-rate income (capital gains, dividends) has its own caps and is not modelled.
 * Source: https://wm.incometaxindia.gov.in/w/%E2%80%8Btax-rates-2 (Tax Year 2026–27).
 */

import type { TaxSlab } from "@/lib/config/financial-year";
import type { TaxRegime } from "@/types/salary";
import { progressiveTax } from "./income-tax";

export type SurchargeBand = { above: number; rate: number };

export const SURCHARGE_BANDS: Record<TaxRegime, readonly SurchargeBand[]> = {
  new: [
    { above: 5_000_000, rate: 0.1 },
    { above: 10_000_000, rate: 0.15 },
    { above: 20_000_000, rate: 0.25 },
  ],
  old: [
    { above: 5_000_000, rate: 0.1 },
    { above: 10_000_000, rate: 0.15 },
    { above: 20_000_000, rate: 0.25 },
    { above: 50_000_000, rate: 0.37 },
  ],
};

/** Surcharge on slab tax, limited so crossing a threshold never costs more than the income above it. */
export function computeSurcharge(
  taxableIncome: number,
  taxAfterRebate: number,
  slabs: readonly TaxSlab[],
  bands: readonly SurchargeBand[]
): number {
  let index = -1;
  for (let i = 0; i < bands.length; i++) {
    if (taxableIncome > bands[i].above) index = i;
  }
  if (index < 0 || taxAfterRebate <= 0) return 0;

  const band = bands[index];
  const rateBelow = index === 0 ? 0 : bands[index - 1].rate;
  const withFullSurcharge = taxAfterRebate * (1 + band.rate);
  const ceiling =
    progressiveTax(band.above, slabs) * (1 + rateBelow) + (taxableIncome - band.above);
  return Math.max(0, Math.min(withFullSurcharge, ceiling) - taxAfterRebate);
}
