import { describe, expect, it } from "vitest";
import { OFFER_EXAMPLE, firstYearGrossCash, recurringGrossCash } from "@/lib/content/offer-comparison-example";

describe("fictional offer cash scenarios (₹ lakh)", () => {
  const { a, b } = OFFER_EXAMPLE;

  it("reconciles CTC components for both offers", () => {
    for (const offer of [a, b]) {
      expect(offer.fixedGross + offer.targetVariable + offer.joiningBonus + offer.employerCosts).toBe(offer.ctc);
    }
    expect((b.fixedGross - a.fixedGross) * 100_000 / 12).toBeCloseTo(16_666.67, 2);
  });

  it("illustrates downside, midpoint and full payout with joining bonus", () => {
    expect(([0, 50, 100] as const).map((p) => firstYearGrossCash(a, p))).toEqual([16, 17.5, 19]);
    expect(([0, 50, 100] as const).map((p) => firstYearGrossCash(b, p))).toEqual([17, 17.5, 18]);
  });

  it("excludes the joining bonus and employer costs from recurring gross cash", () => {
    expect(recurringGrossCash(a, 0)).toBe(15);
    expect(recurringGrossCash(b, 0)).toBe(17);
    expect(recurringGrossCash(a, 100)).toBe(18);
    expect(recurringGrossCash(b, 100)).toBe(18);
  });
});
