/**
 * Paid Job Offer Review (Topmate) — optional commercial upsell.
 * Keep destination URL and commercial copy centralized; never append calculator inputs.
 *
 * Important for Next.js: production paths must read `process.env.NEXT_PUBLIC_*`
 * as static member expressions so the bundler can inline values into the client bundle.
 */
import { OFFER_REVIEW_CHECKOUT_URL } from "@/lib/content/offer-review";

export const OFFER_REVIEW_SERVICE_URL = OFFER_REVIEW_CHECKOUT_URL;

/** Categorical analytics placements — do not invent free-form strings at call sites. */
export const OFFER_REVIEW_CTA_PLACEMENTS = ["offer_comparison_result", "salary_hike_result"] as const;
export type OfferReviewCtaPlacement = (typeof OFFER_REVIEW_CTA_PLACEMENTS)[number];

/** Copy for surfaces that list the paid review outside the calculator card. */
export const OFFER_REVIEW_COPY = {
  pricePrimary: "₹499",
  priceNote: "plus applicable Topmate platform fee",
  externalPaidNotice:
    "Optional external paid service on Topmate. The free offer comparison calculator stays fully available without booking.",
  capacityReachedLabel: "Pilot capacity reached",
  capacityReachedHint:
    "New review slots are temporarily closed. The free calculator above still works as usual.",
} as const;

/** Loose env bag so unit tests can pass partial public flags without NODE_ENV. */
type PublicEnv = Record<string, string | undefined>;

/**
 * Master switch. Fail closed: unset / any value other than `"true"` hides the card.
 * Set `NEXT_PUBLIC_ENABLE_OFFER_REVIEW_CTA=true` for local preview or a controlled pilot.
 */
export function isOfferReviewCtaEnabled(env?: PublicEnv): boolean {
  // When a bag is passed (including `{}`), do not fall through to process.env —
  // that keeps unit tests hermetic while production call sites omit `env`.
  const value =
    env !== undefined
      ? env.NEXT_PUBLIC_ENABLE_OFFER_REVIEW_CTA
      : process.env.NEXT_PUBLIC_ENABLE_OFFER_REVIEW_CTA;
  return value === "true";
}

/**
 * Capacity kill switch for the outbound CTA only.
 * When `NEXT_PUBLIC_OFFER_REVIEW_CAPACITY_REACHED=true`, the card may still render
 * (if enabled) but the Topmate link is replaced with a non-interactive notice.
 */
export function isOfferReviewCapacityOpen(env?: PublicEnv): boolean {
  const value =
    env !== undefined
      ? env.NEXT_PUBLIC_OFFER_REVIEW_CAPACITY_REACHED
      : process.env.NEXT_PUBLIC_OFFER_REVIEW_CAPACITY_REACHED;
  return value !== "true";
}

export type OfferReviewCtaState =
  | { visible: false }
  | { visible: true; bookingOpen: true; href: typeof OFFER_REVIEW_SERVICE_URL }
  | { visible: true; bookingOpen: false; href: null };

export function getOfferReviewCtaState(env?: PublicEnv): OfferReviewCtaState {
  if (!isOfferReviewCtaEnabled(env)) return { visible: false };
  if (!isOfferReviewCapacityOpen(env)) {
    return { visible: true, bookingOpen: false, href: null };
  }
  return {
    visible: true,
    bookingOpen: true,
    href: OFFER_REVIEW_SERVICE_URL,
  };
}
