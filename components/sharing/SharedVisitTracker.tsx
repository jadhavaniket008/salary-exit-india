"use client";

import { useEffect } from "react";
import { Container } from "@/components/ui";
import { useQueryParam } from "@/hooks/useQueryParam";
import { trackEvent } from "@/lib/analytics/events";
import { CONSENT_UPDATED_EVENT } from "@/lib/consent";

/**
 * Records a tool view and, for links created by the share panel, a referred
 * visit. Recipients of a shared link also get a short note about what they see.
 */
export function SharedVisitTracker({ tool }: { tool: string }) {
  const shared = useQueryParam("utm_source") === "share";
  const scenario = useQueryParam("scenario");

  useEffect(() => {
    let timer = 0;
    // Third-party scripts load after hydration (or after consent), so defer.
    const record = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        trackEvent("calculator_view", { tool });
        if (new URLSearchParams(window.location.search).get("utm_source") === "share") {
          trackEvent("shared_scenario_visit", { tool });
        }
      }, 1500);
    };
    record();
    window.addEventListener(CONSENT_UPDATED_EVENT, record);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(CONSENT_UPDATED_EVENT, record);
    };
  }, [tool]);

  if (!shared) return null;
  return (
    <Container className="max-w-3xl pt-4">
      <p role="note" className="rounded-xl border border-border bg-surface-subtle p-4 text-sm leading-relaxed text-foreground">
        <strong>Someone shared this SalaryExit tool with you.</strong> The link does not carry their salary or anything
        they typed. Enter your own figures to get your own estimate; Reset clears them.
        {scenario ? " Any scenario loaded from this link uses fictional, illustrative figures." : ""}
      </p>
    </Container>
  );
}
