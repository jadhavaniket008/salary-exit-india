import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getOfferReviewCtaState,
  isOfferReviewCapacityOpen,
  isOfferReviewCtaEnabled,
  OFFER_REVIEW_SERVICE_URL,
} from "@/lib/monetization/offer-review";
import { OFFER_REVIEW_CHECKOUT_URL, OFFER_REVIEW_PRICE_INR } from "@/lib/content/offer-review";
import { trackOfferCompareSubmit, trackOfferReviewCta } from "@/lib/analytics/client";

describe("offer review CTA configuration", () => {
  it("fails closed until explicitly enabled", () => {
    expect(isOfferReviewCtaEnabled({})).toBe(false);
    expect(isOfferReviewCtaEnabled({ NEXT_PUBLIC_ENABLE_OFFER_REVIEW_CTA: "false" })).toBe(false);
    expect(isOfferReviewCtaEnabled({ NEXT_PUBLIC_ENABLE_OFFER_REVIEW_CTA: "true" })).toBe(true);
  });

  it("treats capacity-reached as a CTA kill switch without changing the destination URL constant", () => {
    expect(isOfferReviewCapacityOpen({})).toBe(true);
    expect(
      isOfferReviewCapacityOpen({ NEXT_PUBLIC_OFFER_REVIEW_CAPACITY_REACHED: "true" })
    ).toBe(false);
    expect(OFFER_REVIEW_SERVICE_URL).toBe("https://topmate.io/salaryexitindia/2426676");
  });

  it("exposes booking state for open, closed, and hidden modes", () => {
    expect(getOfferReviewCtaState({})).toEqual({ visible: false });
    expect(
      getOfferReviewCtaState({ NEXT_PUBLIC_ENABLE_OFFER_REVIEW_CTA: "true" })
    ).toEqual({
      visible: true,
      bookingOpen: true,
      href: OFFER_REVIEW_SERVICE_URL,
    });
    expect(
      getOfferReviewCtaState({
        NEXT_PUBLIC_ENABLE_OFFER_REVIEW_CTA: "true",
        NEXT_PUBLIC_OFFER_REVIEW_CAPACITY_REACHED: "true",
      })
    ).toEqual({ visible: true, bookingOpen: false, href: null });
  });

  it("uses one static booking URL and price with no calculator payload channel", () => {
    expect(OFFER_REVIEW_SERVICE_URL).toBe(OFFER_REVIEW_CHECKOUT_URL);
    expect(OFFER_REVIEW_PRICE_INR).toBe(499);
    expect(OFFER_REVIEW_SERVICE_URL).toMatch(/^https:\/\/topmate\.io\/salaryexitindia\/\d+$/);
  });
});

describe("offer_review_cta_click measurement", () => {
  let consent: boolean;
  const gtag = vi.fn();
  const plausible = vi.fn();

  beforeEach(() => {
    consent = true;
    gtag.mockClear();
    plausible.mockClear();
    vi.stubEnv("NEXT_PUBLIC_ENABLE_CONSENT_BANNER", "true");
    vi.stubGlobal("window", { gtag, plausible });
    vi.stubGlobal("localStorage", {
      getItem: () => JSON.stringify({ necessary: true, analytics: consent, ads: false }),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("preserves offer_compare_submit and adds a categorical review CTA event", () => {
    trackOfferCompareSubmit();
    trackOfferReviewCta("click", "salary_hike_result");

    expect(gtag).toHaveBeenNthCalledWith(1, "event", "offer_compare_submit", undefined);
    expect(gtag).toHaveBeenNthCalledWith(2, "event", "offer_review_cta_click", {
      cta_placement: "salary_hike_result",
    });
    expect(plausible).toHaveBeenCalledWith("offer_review_cta_click", {
      props: { cta_placement: "salary_hike_result" },
    });
  });

  it("never emits purchase, revenue, lead, or salary/employer payloads", () => {
    trackOfferReviewCta("click");
    const serialized = JSON.stringify(gtag.mock.calls);
    expect(serialized).not.toMatch(/purchase|generate_lead|value|currency|revenue/i);
    expect(serialized).not.toMatch(/salary|ctc|employer|company|email|offer_name|in_hand/i);
  });

  it("no-ops when analytics consent is withdrawn", () => {
    consent = false;
    trackOfferReviewCta("click");
    expect(gtag).not.toHaveBeenCalled();
    expect(plausible).not.toHaveBeenCalled();
  });
});
