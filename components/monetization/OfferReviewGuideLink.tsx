"use client";

import Link from "next/link";
import { trackOfferReviewSample, type OfferReviewSampleClickPlacement } from "@/lib/analytics/client";
import { OFFER_REVIEW_PRICE_INR } from "@/lib/content/offer-review";
import { ROUTES } from "@/lib/routes";

type Props = {
  placement: Exclude<OfferReviewSampleClickPlacement, "offer_comparison_result">;
};

/** Contextual free sample link; preserves original acquisition source and sends no user inputs. */
export function OfferReviewGuideLink({ placement }: Props) {
  return (
    <p className="rounded-lg border border-border bg-surface-subtle p-4">
      <strong>Comparing actual job offers?</strong>{" "}
      <Link
        href={ROUTES.offerReviewSampleReport}
        prefetch={false}
        onClick={() => trackOfferReviewSample("click", placement)}
        onAuxClick={(event) => {
          if (event.button === 1) trackOfferReviewSample("click", placement);
        }}
      >
        See a free fictional written review
      </Link>{" "}
      before you decide.
      <span className="mt-2 block text-sm">
        Optional personalized review: ₹{OFFER_REVIEW_PRICE_INR} + applicable platform fee.
      </span>
    </p>
  );
}
