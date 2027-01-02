"use client";

import type { ReactNode } from "react";
import { trackBusinessInquiry } from "@/lib/analytics/client";

const TOPICS = {
  embed: {
    offerId: "supported_embed_pilot",
    subject: "SalaryExit supported embed pilot",
    body: "Company / website:\nUse case and audience:\nPage to embed on:\nApproximate monthly visitors:\nSetup or support needed:\nTarget launch date:\n",
  },
  recruiter: {
    offerId: "recruiter_pilot",
    subject: "SalaryExit recruiter pilot",
    body: "Company / website:\nHiring team size:\nOffers explained per month:\nFeatures needed:\nTarget start date:\n\nPlease do not include candidate details.\n",
  },
} as const;

export function BusinessInquiryLink({ email, placement, topic = "embed", className, children }: {
  email: string; placement: "business_hero" | "business_footer"; topic?: keyof typeof TOPICS;
  className?: string; children: ReactNode;
}) {
  const { offerId, subject, body } = TOPICS[topic];
  return <a href={`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
    className={className} onClick={() => trackBusinessInquiry(placement, offerId)}>{children}</a>;
}
