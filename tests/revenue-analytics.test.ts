import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { trackAffiliateClick, trackBusinessInquiry, trackEmbedCodeCopied,
  trackNewsletterSignup, trackOfferCompareClick, trackResourceDownload,
  trackLpa12CalculatorEntry, trackLpa12ExampleCompleted, trackLpa45ToolEntry,
  trackOfferReviewCta, trackOfferReviewSample } from "@/lib/analytics/client";

describe("consented intent measurement", () => {
  let consent: boolean;
  const gtag = vi.fn();
  const plausible = vi.fn();
  beforeEach(() => {
    consent = true;
    gtag.mockClear(); plausible.mockClear();
    vi.stubEnv("NEXT_PUBLIC_ENABLE_CONSENT_BANNER", "true");
    vi.stubGlobal("window", { gtag, plausible });
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ necessary: true, analytics: consent, ads: false }) });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("records business intent without manufacturing a lead or purchase", () => {
    trackBusinessInquiry("business_hero");
    expect(gtag).toHaveBeenCalledExactlyOnceWith("event", "business_inquiry_click", {
      cta_placement: "business_hero", offer_id: "supported_embed_pilot",
    });
  });
  it("keeps CTA placement separate from traffic source", () => {
    trackOfferCompareClick("linkedin_post_link");
    expect(gtag).toHaveBeenCalledWith("event", "offer_compare_click", { cta_placement: "linkedin_post_link" });
  });
  it("sends only categorical resource, partner and signup data", () => {
    trackResourceDownload("csv"); trackEmbedCodeCopied(); trackNewsletterSignup(); trackAffiliateClick("Zerodha", "investing");
    expect(gtag.mock.calls.map((c) => c[1])).toEqual(["resource_download_click", "embed_code_copy", "sign_up", "affiliate_link_click"]);
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/email|salary_amount|purchase|generate_lead/);
  });
  it("measures only categorical 12 LPA guide-to-calculator intent and completion", () => {
    trackLpa12CalculatorEntry();
    trackLpa12ExampleCompleted();
    expect(gtag.mock.calls).toEqual([
      ["event", "lpa12_example_cta_click", { cta_placement: "lpa_12_hero" }],
      ["event", "lpa12_example_calculation_complete", undefined],
    ]);
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/salary_amount|gross_amount|income_value/);
  });
  it("records explicit 45 LPA tool choices only with analytics opt-in", () => {
    trackLpa45ToolEntry("ctc_to_in_hand");
    trackLpa45ToolEntry("offer_comparison");
    const expected = [
      { cta_placement: "lpa_45_hero", destination_tool: "ctc_to_in_hand" },
      { cta_placement: "lpa_45_hero", destination_tool: "offer_comparison" },
    ];
    expect(gtag.mock.calls).toEqual(expected.map((params) => ["event", "lpa45_tool_entry", params]));
    expect(plausible.mock.calls).toEqual(expected.map((props) => ["lpa45_tool_entry", { props }]));
    consent = false;
    trackLpa45ToolEntry("offer_comparison");
    consent = true;
    vi.stubEnv("NEXT_PUBLIC_ENABLE_CONSENT_BANNER", "false");
    trackLpa45ToolEntry("ctc_to_in_hand");
    expect(gtag).toHaveBeenCalledTimes(2);
    expect(plausible).toHaveBeenCalledTimes(2);
  });
  it("stops custom events after withdrawal even when the loaded functions remain", () => {
    consent = false;
    trackBusinessInquiry("business_footer"); trackResourceDownload("json"); trackOfferCompareClick("result");
    expect(gtag).not.toHaveBeenCalled(); expect(plausible).not.toHaveBeenCalled();
  });
  it("fails closed when consent storage is unavailable", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); } });
    expect(() => trackNewsletterSignup()).not.toThrow();
    expect(gtag).not.toHaveBeenCalled();
  });

  it("records the review impression and outbound click with only placement", () => {
    expect(trackOfferReviewCta("impression")).toBe(true);
    expect(trackOfferReviewCta("click")).toBe(true);
    const placement = { cta_placement: "offer_comparison_result" };
    expect(gtag.mock.calls).toEqual([
      ["event", "offer_review_cta_impression", placement],
      ["event", "offer_review_cta_click", placement],
    ]);
    expect(plausible.mock.calls).toEqual([
      ["offer_review_cta_impression", { props: placement }],
      ["offer_review_cta_click", { props: placement }],
    ]);
  });

  it("measures preview entry, view and checkout intent separately without user data", () => {
    expect(trackOfferReviewSample("click")).toBe(true);
    expect(trackOfferReviewSample("view")).toBe(true);
    expect(trackOfferReviewSample("checkout_click")).toBe(true);
    const result = { cta_placement: "offer_comparison_result" };
    const sample = { cta_placement: "offer_review_sample" };
    expect(gtag.mock.calls).toEqual([
      ["event", "offer_review_sample_click", result],
      ["event", "offer_review_sample_view", sample],
      ["event", "offer_review_sample_checkout_click", sample],
    ]);
    expect(plausible.mock.calls).toEqual([
      ["offer_review_sample_click", { props: result }],
      ["offer_review_sample_view", { props: sample }],
      ["offer_review_sample_checkout_click", { props: sample }],
    ]);
  });

  it("distinguishes city guide sample clicks using categorical, consent-gated placement", () => {
    const placements = ["pune_salary_guide", "bangalore_salary_guide"] as const;
    for (const placement of placements) expect(trackOfferReviewSample("click", placement)).toBe(true);
    expect(gtag.mock.calls).toEqual(placements.map((cta_placement) =>
      ["event", "offer_review_sample_click", { cta_placement }]));
    expect(plausible.mock.calls).toEqual(placements.map((cta_placement) =>
      ["offer_review_sample_click", { props: { cta_placement } }]));
    consent = false;
    for (const placement of placements) expect(trackOfferReviewSample("click", placement)).toBe(false);
    expect(gtag).toHaveBeenCalledTimes(2);
    expect(plausible).toHaveBeenCalledTimes(2);
  });

  it("does not count sample intent or view without explicit consent and a destination", () => {
    const actions = ["click", "view", "checkout_click"] as const;
    consent = false;
    for (const action of actions) expect(trackOfferReviewSample(action)).toBe(false);
    consent = true;
    vi.stubEnv("NEXT_PUBLIC_ENABLE_CONSENT_BANNER", "false");
    for (const action of actions) expect(trackOfferReviewSample(action)).toBe(false);
    vi.stubEnv("NEXT_PUBLIC_ENABLE_CONSENT_BANNER", "true");
    vi.stubGlobal("window", {});
    for (const action of actions) expect(trackOfferReviewSample(action)).toBe(false);
    expect(gtag).not.toHaveBeenCalled();
    expect(plausible).not.toHaveBeenCalled();
  });

  it("suppresses review events after withdrawal or with a disabled consent banner", () => {
    consent = false;
    expect(trackOfferReviewCta("impression")).toBe(false);
    expect(trackOfferReviewCta("click")).toBe(false);
    consent = true;
    vi.stubEnv("NEXT_PUBLIC_ENABLE_CONSENT_BANNER", "false");
    expect(trackOfferReviewCta("impression")).toBe(false);
    expect(trackOfferReviewCta("click")).toBe(false);
    expect(gtag).not.toHaveBeenCalled();
    expect(plausible).not.toHaveBeenCalled();
  });

  it("does not count an impression as sent without consent or a loaded destination", () => {
    vi.stubGlobal("localStorage", { getItem: () => "invalid JSON" });
    expect(trackOfferReviewCta("impression")).toBe(false);
    vi.stubGlobal("localStorage", { getItem: () => '{"necessary":true,"analytics":true,"ads":false}' });
    vi.stubGlobal("window", {});
    expect(trackOfferReviewCta("impression")).toBe(false);
    expect(gtag).not.toHaveBeenCalled();
    expect(plausible).not.toHaveBeenCalled();
  });
});
