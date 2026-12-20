// Fictional offer-letter amounts in lakh INR, before tax and employee deductions.
export type OfferExample = {
  ctc: number;
  fixedGross: number;
  targetVariable: number;
  joiningBonus: number;
  employerCosts: number;
};

export const OFFER_EXAMPLE = {
  a: { ctc: 20, fixedGross: 15, targetVariable: 3, joiningBonus: 1, employerCosts: 1 },
  b: { ctc: 19, fixedGross: 17, targetVariable: 1, joiningBonus: 0, employerCosts: 1 },
} as const satisfies Record<"a" | "b", OfferExample>;

type PayoutPercent = 0 | 50 | 100;

export function recurringGrossCash(offer: OfferExample, percent: PayoutPercent): number {
  return offer.fixedGross + offer.targetVariable * percent / 100;
}

// Assumes the stated joining bonus is paid in full and retained.
export function firstYearGrossCash(offer: OfferExample, percent: PayoutPercent): number {
  return recurringGrossCash(offer, percent) + offer.joiningBonus;
}
