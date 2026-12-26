"use client";

import Link from "next/link";
import { trackLpa45ToolEntry } from "@/lib/analytics/client";
import { ROUTES } from "@/lib/routes";

/** The two free tools answer different questions; neither pre-fills a quoted CTC as gross. */
export function Lpa45ToolLinks() {
  return (
    <div className="space-y-2 rounded-xl border border-border bg-surface p-4">
      <p className="text-sm leading-relaxed text-foreground-secondary">
        Have a ₹45 lakh offer? Check whether the amount includes employer costs or variable pay.
        Calculate your actual take-home, or compare two offers using their estimated monthly in-hand pay.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Link
          href={ROUTES.ctcToInHandCalculator}
          onClick={() => trackLpa45ToolEntry("ctc_to_in_hand")}
          className="inline-flex items-center justify-center rounded-lg bg-accent-solid px-4 py-2 text-sm font-semibold text-white"
        >
          Calculate my in-hand salary
        </Link>
        <Link
          href={ROUTES.offerComparisonCalculator}
          onClick={() => trackLpa45ToolEntry("offer_comparison")}
          className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-surface-subtle"
        >
          Compare two job offers (free)
        </Link>
      </div>
    </div>
  );
}
