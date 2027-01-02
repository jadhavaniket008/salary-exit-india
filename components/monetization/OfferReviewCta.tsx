"use client";

import { useEffect, useId, useRef } from "react";
import { Card } from "@/components/ui";
import { trackOfferReviewCta, trackOfferReviewSample } from "@/lib/analytics/client";
import { CONSENT_UPDATED_EVENT } from "@/lib/consent";
import { OFFER_REVIEW_CHECKOUT_URL, OFFER_REVIEW_PRICE_INR } from "@/lib/content/offer-review";
import {
  isOfferReviewCapacityOpen,
  isOfferReviewCtaEnabled,
  type OfferReviewCtaPlacement,
} from "@/lib/monetization/offer-review";
import { ROUTES } from "@/lib/routes";

const visibleFraction = 0.5;

type Props = {
  /** Categorical placement for consent-gated analytics. Never include offer payloads. */
  placement?: OfferReviewCtaPlacement;
};

/** Optional paid review card. Hidden unless the env switch is on; never reads calculator inputs. */
export function OfferReviewCta({ placement = "offer_comparison_result" }: Props) {
  if (!isOfferReviewCtaEnabled()) return null;
  return <OfferReviewCard placement={placement} />;
}

function OfferReviewCard({ placement }: Required<Props>) {
  const card = useRef<HTMLElement>(null);
  const impressionSent = useRef(false);
  const headingId = useId();
  const bookingOpen = isOfferReviewCapacityOpen();

  useEffect(() => {
    const element = card.current;
    if (!element || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < visibleFraction || impressionSent.current) return;
      impressionSent.current = trackOfferReviewCta("impression", placement);
      if (impressionSent.current) observer.disconnect();
    }, { threshold: visibleFraction });

    function observeVisibility() {
      if (impressionSent.current || !element) return;
      observer.disconnect();
      observer.observe(element);
    }

    observeVisibility();
    window.addEventListener(CONSENT_UPDATED_EVENT, observeVisibility);
    return () => {
      observer.disconnect();
      window.removeEventListener(CONSENT_UPDATED_EVENT, observeVisibility);
    };
  }, [placement]);

  return (
    <section ref={card} aria-labelledby={headingId}>
      <Card variant="subtle" className="grid gap-4 p-5 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="space-y-2">
          <h2 id={headingId} className="text-lg font-semibold leading-snug text-foreground">
            Need a second opinion before accepting your job offer?
          </h2>
          <p className="max-w-prose text-sm leading-relaxed text-foreground-secondary">
            Get a personalized written compensation comparison, downside scenarios, estimated take-home
            where inputs permit, and practical questions to ask HR.
          </p>
        </div>
        <div className="space-y-2 lg:min-w-52">
          <p className="text-sm text-foreground-secondary">
            <strong className="text-base text-foreground">₹{OFFER_REVIEW_PRICE_INR}</strong> + applicable platform fee
            <span className="block">Written response within 48 hours</span>
          </p>
          {bookingOpen ? (
            <a
              href={OFFER_REVIEW_CHECKOUT_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Get my offer reviewed on Topmate (opens in a new tab)"
              onClick={() => trackOfferReviewCta("click", placement)}
              onAuxClick={(event) => {
                if (event.button === 1) trackOfferReviewCta("click", placement);
              }}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-accent-solid px-4 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-accent-solid-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              Get my offer reviewed
            </a>
          ) : (
            <p role="status" className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground-secondary">
              New review slots are temporarily closed. The free calculator still works.
            </p>
          )}
          <a
            href={ROUTES.offerReviewSampleReport}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View free sample report (opens in a new tab)"
            onClick={() => trackOfferReviewSample("click")}
            onAuxClick={(event) => {
              if (event.button === 1) trackOfferReviewSample("click");
            }}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border px-4 py-2.5 text-center text-sm font-medium text-foreground transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            View sample report (free)
          </a>
          <p className="text-xs text-foreground-secondary">Paid review via Topmate. Calculator entries are not sent with the link.</p>
        </div>
      </Card>
    </section>
  );
}
