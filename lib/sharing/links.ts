/**
 * Share URLs carry only a tool id, channel and (optionally) a predefined
 * fictional scenario id — never user inputs.
 */

import { CARD_SITE, type ShareCard } from "@/lib/sharing/card";

export type ShareChannel = "copy" | "native" | "whatsapp" | "linkedin";

const SAFE_ID = /^[a-z0-9-]{1,48}$/;

export function buildShareUrl(input: {
  origin: string;
  path: string;
  tool: string;
  channel: ShareChannel;
  scenarioId?: string;
}): string {
  const url = new URL(input.path, input.origin);
  url.search = "";
  url.hash = "";
  if (input.scenarioId && SAFE_ID.test(input.scenarioId)) {
    url.searchParams.set("scenario", input.scenarioId);
  }
  url.searchParams.set("utm_source", "share");
  url.searchParams.set("utm_medium", input.channel);
  url.searchParams.set("utm_campaign", input.tool.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
  return url.toString();
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function linkedinShareUrl(url: string): string {
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
}

/** Plain-text summary matching what the card shows. Names the site even without a link. */
export function cardSummaryText(card: Pick<ShareCard, "headline" | "primaryValue" | "primaryLabel" | "badge">): string {
  const separator = /[?!.]$/.test(card.headline) ? " " : ": ";
  const basis = card.badge === "Illustrative" ? "Illustrative figures" : "Estimate";
  return `${card.headline}${separator}${card.primaryValue} ${card.primaryLabel}. ${basis} from SalaryExit (${CARD_SITE}).`;
}
