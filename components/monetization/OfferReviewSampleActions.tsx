"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { trackOfferReviewSample } from "@/lib/analytics/client";
import { CONSENT_UPDATED_EVENT, readConsentFromStorage } from "@/lib/consent";
import { OFFER_REVIEW_CHECKOUT_URL, OFFER_REVIEW_PRICE_INR } from "@/lib/content/offer-review";
import { ROUTES } from "@/lib/routes";

export function OfferReviewSampleView() {
  const sent = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function attempt(remaining: number) {
      if (sent.current || document.visibilityState !== "visible" ||
        process.env.NEXT_PUBLIC_ENABLE_CONSENT_BANNER !== "true") return;
      try {
        if (readConsentFromStorage()?.analytics !== true) return;
      } catch {
        return;
      }
      sent.current = trackOfferReviewSample("view");
      // The site's consent-gated scripts initialize asynchronously after hydration.
      if (!sent.current && remaining > 0) {
        timer = setTimeout(() => attempt(remaining - 1), 250);
      }
    }

    function refresh() {
      clearTimeout(timer);
      attempt(40);
    }

    refresh();
    window.addEventListener(CONSENT_UPDATED_EVENT, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(CONSENT_UPDATED_EVENT, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return null;
}

export function OfferReviewSampleActions() {
  return (
    <div className="space-y-4 rounded-xl border border-border p-5 sm:p-6">
      <h2 className="text-xl font-semibold text-foreground">Get your own job offers reviewed</h2>
      <p className="text-sm leading-relaxed text-foreground-secondary">
        <strong className="text-foreground">₹{OFFER_REVIEW_PRICE_INR}</strong> + applicable platform fee.
        Written response within 48 hours. No call required. No calculator entries are sent to Topmate.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <a
          href={OFFER_REVIEW_CHECKOUT_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Get my offer reviewed on Topmate (opens in a new tab)"
          onClick={() => trackOfferReviewSample("checkout_click")}
          onAuxClick={(event) => {
            if (event.button === 1) trackOfferReviewSample("checkout_click");
          }}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent-solid px-5 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-accent-solid-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Get my offer reviewed
        </a>
        <Link href={ROUTES.offerComparisonCalculator}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-5 py-2.5 text-center text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
          Compare offers for free
        </Link>
      </div>
      <p className="text-xs text-foreground-secondary">Check the final price and terms on Topmate before paying.</p>
    </div>
  );
}
