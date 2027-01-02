"use client";

import type { CalculatorSlug } from "@/lib/routes";
import type { AffiliateContext } from "@/lib/content/affiliate-links";
import type { OfferReviewCtaPlacement } from "@/lib/monetization/offer-review";
import { readConsentFromStorage } from "@/lib/consent";
import { canonicalToolId } from "@/lib/analytics/events";

/**
 * Client-side measurement helpers. They **no-op** until GA4 and/or Plausible scripts are
 * present on `window` (injected by `ThirdPartyRootScripts` only when env vars are set and
 * consent allows analytics — see `docs/analytics.md`).
 */

function analyticsAllowed(requireOptIn = false): boolean {
  if (typeof window === "undefined") return false;
  if (process.env.NEXT_PUBLIC_ENABLE_CONSENT_BANNER !== "true") return !requireOptIn;
  try {
    return readConsentFromStorage()?.analytics === true;
  } catch {
    return false;
  }
}

function gtagEvent(name: string, params?: Record<string, string | number | boolean>) {
  if (!analyticsAllowed()) return;
  const g = window.gtag;
  if (typeof g !== "function") return;
  g("event", name, params);
}

/** Plausible custom events accept string props in most setups. */
function plausibleEvent(name: string, props?: Record<string, string>) {
  if (!analyticsAllowed()) return;
  const p = window.plausible;
  if (typeof p !== "function") return;
  p(name, props ? { props } : undefined);
}

const sentOnce = new Set<string>();

/** Run `send` once per page load, remembering it only if it could reach a provider. */
function oncePerPage(key: string, send: () => void): void {
  if (sentOnce.has(key) || !analyticsAllowed()) return;
  if (typeof window.gtag !== "function" && typeof window.plausible !== "function") return;
  sentOnce.add(key);
  send();
}

/** First successful calculation on a calculator, once per page load. */
export function trackCalculatorUse(slug: CalculatorSlug): void {
  const params = { calculator_slug: slug, tool: canonicalToolId(slug) };
  oncePerPage(`calculator_use:${slug}`, () => {
    gtagEvent("calculator_use", params);
    plausibleEvent("calculator_use", params);
  });
}

/** User explicitly chose the prefilled 12 LPA gross calculator example. */
export function trackLpa12CalculatorEntry(): void {
  gtagEvent("lpa12_example_cta_click", { cta_placement: "lpa_12_hero" });
  plausibleEvent("lpa12_example_cta_click", { cta_placement: "lpa_12_hero" });
}

/** First valid calculation after opening from the 12 LPA example (once per mount). */
export function trackLpa12ExampleCompleted(): void {
  gtagEvent("lpa12_example_calculation_complete");
  plausibleEvent("lpa12_example_calculation_complete");
}

/** Explicitly opted-in, categorical click intent only; not a completed calculation or sale. */
export function trackLpa45ToolEntry(destination: "ctc_to_in_hand" | "offer_comparison"): void {
  if (!analyticsAllowed(true)) return;
  const params = { cta_placement: "lpa_45_hero", destination_tool: destination };
  gtagEvent("lpa45_tool_entry", params);
  plausibleEvent("lpa45_tool_entry", params);
}

/** First meaningful input change, once per page load. */
export function trackCalculatorStarted(slug: CalculatorSlug): void {
  const params = { calculator_slug: slug, tool: canonicalToolId(slug) };
  oncePerPage(`calculator_started:${slug}`, () => {
    gtagEvent("calculator_started", params);
    plausibleEvent("calculator_started", params);
  });
}

/** User switched between "I know my CTC" and "I know my gross salary" input modes. */
export function trackInputModeSelected(
  slug: CalculatorSlug,
  fromMode: string,
  toMode: string
): void {
  const params = { calculator_slug: slug, from_mode: fromMode, to_mode: toMode };
  gtagEvent("salary_input_mode_selected", params);
  plausibleEvent("salary_input_mode_selected", {
    calculator_slug: slug,
    from_mode: fromMode,
    to_mode: toMode,
  });
}

/** Click toward another calculator from within a result/next-steps block. */
export function trackNextToolClicked(sourceTool: CalculatorSlug, destinationTool: string): void {
  const params = { source_tool: sourceTool, destination_tool: destinationTool };
  gtagEvent("next_tool_clicked", params);
  plausibleEvent("next_tool_clicked", { source_tool: sourceTool, destination_tool: destinationTool });
}

/** First time inputs produce a valid modeled result in a session (live-updated tool). */
export function trackSalaryRealityCheckUse(options: { embed: boolean }): void {
  const params = { embed: options.embed ? "true" : "false" };
  gtagEvent("salary_reality_check_use", params);
  plausibleEvent("salary_reality_check_use", {
    embed: options.embed ? "embed" : "full",
  });
}

/** User ran a ranking on the offer comparison tool. */
export function trackOfferCompareSubmit(): void {
  oncePerPage("offer_compare_submit", () => {
    gtagEvent("offer_compare_submit");
    plausibleEvent("offer_compare_submit");
  });
}

/** User clicked a navigation CTA toward offer comparison (e.g. from Salary Reality Check “Next steps”). */
export function trackOfferCompareClick(placement: string): void {
  const params = { cta_placement: placement };
  gtagEvent("offer_compare_click", params);
  plausibleEvent("offer_compare_click", params);
}

/** Viewable review CTA or outbound click. Both require explicit analytics consent. */
export function trackOfferReviewCta(
  action: "impression" | "click",
  placement: OfferReviewCtaPlacement = "offer_comparison_result",
): boolean {
  if (!analyticsAllowed(true)) return false;
  if (typeof window.gtag !== "function" && typeof window.plausible !== "function") return false;

  const event = action === "impression" ? "offer_review_cta_impression" : "offer_review_cta_click";
  const params = { cta_placement: placement };
  gtagEvent(event, params);
  plausibleEvent(event, params);
  return true;
}

export type OfferReviewSampleClickPlacement =
  | "offer_comparison_result"
  | "pune_salary_guide"
  | "bangalore_salary_guide";

/** Sample preview engagement, not a lead, purchase or completed review. */
export function trackOfferReviewSample(
  action: "click" | "view" | "checkout_click",
  clickPlacement: OfferReviewSampleClickPlacement = "offer_comparison_result",
): boolean {
  if (!analyticsAllowed(true)) return false;
  if (typeof window.gtag !== "function" && typeof window.plausible !== "function") return false;

  const event = `offer_review_sample_${action}`;
  const params = { cta_placement: action === "click" ? clickPlacement : "offer_review_sample" };
  gtagEvent(event, params);
  plausibleEvent(event, params);
  return true;
}

/** Share / copy actions on Salary Reality Check summary card. */
export function trackShareSummary(action: "copy" | "share_native"): void {
  const params = { action };
  gtagEvent("share_summary", params);
  plausibleEvent("share_summary", { action });
}

/** Outbound click on a partner (affiliate) link — investing or tax-filing CTA blocks. */
export function trackAffiliateClick(partnerName: string, context: AffiliateContext): void {
  const params = { partner_name: partnerName, affiliate_context: context };
  gtagEvent("affiliate_link_click", params);
  plausibleEvent("affiliate_link_click", { partner_name: partnerName, affiliate_context: context });
}

/** Outbound click on the footer "Buy me a coffee" support link. */
export function trackSupportClick(): void {
  gtagEvent("support_link_click");
  plausibleEvent("support_link_click");
}

/** Intent only: opening an email client is not a submitted lead or a sale. */
export function trackBusinessInquiry(placement: string, offerId = "supported_embed_pilot"): void {
  const params = { cta_placement: placement, offer_id: offerId };
  gtagEvent("business_inquiry_click", params);
  plausibleEvent("business_inquiry_click", params);
}

/** Click on a first-party dataset, not proof that the download completed. */
export function trackResourceDownload(format: "csv" | "json"): void {
  const params = { resource_id: "in_hand_salary_model_2026", file_format: format };
  gtagEvent("resource_download_click", params);
  plausibleEvent("resource_download_click", params);
}

export function trackEmbedCodeCopied(): void {
  const params = { resource_id: "in_hand_salary_table" };
  gtagEvent("embed_code_copy", params);
  plausibleEvent("embed_code_copy", params);
}

/** Called only after the subscription endpoint confirms success; never include the email. */
export function trackNewsletterSignup(): void {
  gtagEvent("sign_up", { method: "newsletter" });
  plausibleEvent("sign_up", { method: "newsletter" });
}
