import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageLayout, legalBreadcrumbs } from "@/components/legal/LegalPageLayout";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = buildPageMetadata(
  {
    title: "Refund policy",
    description: "SalaryExit paid reports are not on sale. This page states the current refund position and needs legal review before any sale.",
    keywords: ["refund policy"],
  },
  { canonicalPath: ROUTES.refundPolicy }
);

export default function RefundPolicyPage() {
  return (
    <LegalPageLayout
      title="Refund policy"
      intro="Paid SalaryExit reports are not on sale. This page records that position. It is not a completed legal policy for taking payments."
      breadcrumbs={legalBreadcrumbs("Refund policy", ROUTES.refundPolicy)}
      contentUpdatedAt="1 January 2027"
    >
      <h2>Current position</h2>
      <p>
        Checkout for SalaryExit reports is switched off. No SalaryExit report purchase can be completed on this site, so
        there is no SalaryExit report payment to refund.
      </p>
      <h2>Personalised offer review</h2>
      <p>
        An optional personalised review, when shown, is booked and paid on Topmate. Refunds for that booking follow
        Topmate&apos;s terms, not this page.
      </p>
      <h2>Before any SalaryExit sale</h2>
      <p>
        A lawyer should review refund timing, failed delivery, duplicate charges and consumer-law wording before checkout
        is enabled. Until that review, sales stay off.
      </p>
      <p>
        Questions: <a href="mailto:salaryexitindia@gmail.com">salaryexitindia@gmail.com</a>. See also the{" "}
        <Link href={ROUTES.terms} className="font-medium">
          terms of use
        </Link>
        .
      </p>
    </LegalPageLayout>
  );
}
