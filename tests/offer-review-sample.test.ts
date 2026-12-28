import { describe, expect, it } from "vitest";
import { OFFER_EXAMPLE, firstYearGrossCash, recurringGrossCash } from "@/lib/content/offer-comparison-example";
import { OFFER_REVIEW_CHECKOUT_URL, OFFER_REVIEW_PRICE_INR } from "@/lib/content/offer-review";
import { ROUTES } from "@/lib/routes";
import sitemap from "@/app/sitemap";

describe("fictional paid offer review preview", () => {
  it("preserves existing checkout and price; excludes non-indexable sample from sitemap", () => {
    expect(OFFER_REVIEW_CHECKOUT_URL).toBe("https://topmate.io/salaryexitindia/2426676");
    expect(OFFER_REVIEW_PRICE_INR).toBe(499);
    expect(sitemap().some((page) => page.url.endsWith(ROUTES.offerReviewSampleReport))).toBe(false);
  });

  it("reconciles both fictional CTCs and the scenarios in the public sample", () => {
    const { a, b } = OFFER_EXAMPLE;
    for (const offer of [a, b]) {
      expect(offer.fixedGross + offer.targetVariable + offer.joiningBonus + offer.employerCosts).toBe(offer.ctc);
    }
    expect(Math.round((b.fixedGross - a.fixedGross) * 100_000 / 12)).toBe(16667);
    expect([recurringGrossCash(a, 0), recurringGrossCash(b, 0)]).toEqual([15, 17]);
    expect([firstYearGrossCash(a, 50), firstYearGrossCash(b, 50)]).toEqual([17.5, 17.5]);
    expect([firstYearGrossCash(a, 100), firstYearGrossCash(b, 100)]).toEqual([19, 18]);
    expect([recurringGrossCash(a, 100), recurringGrossCash(b, 100)]).toEqual([18, 18]);
  });
});
