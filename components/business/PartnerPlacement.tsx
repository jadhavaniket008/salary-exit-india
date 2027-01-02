"use client";

import { useSyncExternalStore } from "react";
import { trackEvent } from "@/lib/analytics/events";
import { partnerHref, selectPartner, type PartnerPlacementId } from "@/lib/partnerships";

const subscribe = () => () => {};
const clientToday = () => new Date().toISOString().slice(0, 10);
const serverToday = () => null;

/** Renders nothing unless an approved partner record applies to this placement. */
export function PartnerPlacement({ placement }: { placement: PartnerPlacementId }) {
  // Resolved on the client so review expiry uses the visitor’s date, not the build date.
  const today = useSyncExternalStore(subscribe, clientToday, serverToday);
  const partner = today ? selectPartner(placement, today) : null;
  if (!partner) return null;

  return (
    <aside aria-label="Paid partnership" className="space-y-2 rounded-xl border border-border-strong bg-surface p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-foreground-secondary">Paid partnership</p>
      <h2 className="text-base font-semibold text-foreground">{partner.displayName}</h2>
      <p className="text-sm text-foreground-secondary">{partner.description}</p>
      <p className="text-xs text-foreground-secondary">{partner.eligibility}</p>
      <p className="text-xs text-foreground-secondary">{partner.disclosure}</p>
      <a
        href={partnerHref(partner)}
        target="_blank"
        rel="sponsored noopener noreferrer"
        onClick={() => trackEvent("partnership_click", { partner_id: partner.id, tool: placement })}
        className="inline-flex min-h-11 items-center rounded-lg border border-border-strong px-4 text-sm font-medium text-foreground hover:bg-surface-subtle"
      >
        Visit {partner.displayName} (opens in a new tab)
      </a>
    </aside>
  );
}
