import { RecruiterDemoClient } from "@/components/business/RecruiterDemoClient";
import { BusinessInquiryLink } from "@/components/monetization/BusinessInquiryLink";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { CSV_MAX_ROWS } from "@/lib/business/csv";
import { computeOffer, EXAMPLE_OFFER, OFFER_ASSUMPTIONS, offerSummaryRows, validateOfferFields } from "@/lib/business/offer";
import { PF_OFFICIAL_SOURCE } from "@/lib/config/pf";
import { formatInr } from "@/lib/format-inr";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("recruiterDemo");

function WorkedExample() {
  const validation = validateOfferFields(EXAMPLE_OFFER);
  if (!validation.ok) return null;
  const input = validation.value;
  const result = computeOffer(input);
  return (
    <section aria-labelledby="example-heading" className="space-y-3">
      <h2 id="example-heading" className="text-lg font-semibold text-foreground">Worked example (illustrative)</h2>
      <p className="text-sm leading-relaxed text-foreground-secondary">
        A fictional role with fixed CTC of {formatInr(input.fixedCtc)}, variable target of {formatInr(input.variablePay)},
        joining bonus of {formatInr(input.joiningBonus)}, Basic at {input.basicSharePercent}% and the {input.regime} regime.
      </p>
      <dl className="divide-y divide-border rounded-xl border border-border text-sm">
        {offerSummaryRows(result).map((row) => (
          <div key={row.label} className="flex justify-between gap-3 px-3 py-2">
            <dt className="text-foreground-secondary">{row.label}</dt>
            <dd className="tabular-nums text-foreground">{formatInr(row.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function RecruiterDemoPage() {
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "hello@salaryexit.in";
  return (
    <ToolPageShell
      toolId="recruiterDemo"
      ruleLabel="Tax Year 2026–27 rules"
      sources={[{ label: "PIB: EPF wage ceiling", url: PF_OFFICIAL_SOURCE, note: "Official" }]}
      faq={[
        {
          question: "Is anything uploaded or saved?",
          answer:
            "No. Offer figures, CSV rows, company name and colour are processed in your browser and are cleared when you reload the page.",
        },
        {
          question: "Does the tool rank or screen candidates?",
          answer:
            "No. It only explains pay structures. It does not accept names or personal attributes in CSV files and does not score anyone.",
        },
        {
          question: "Is the printed summary an offer letter?",
          answer: "No. It is an estimate to help a candidate read an offer. Payroll figures and tax can differ.",
        },
      ]}
      content={
        <>
          <WorkedExample />
          <section aria-labelledby="assumptions-heading" className="space-y-2">
            <h2 id="assumptions-heading" className="text-lg font-semibold text-foreground">Assumptions and limits</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              {OFFER_ASSUMPTIONS.map((a) => (
                <li key={a}>{a}</li>
              ))}
              <li>Monthly take-home covers fixed pay only. Variable pay is shown at 100% payout and is not guaranteed.</li>
              <li>Joining bonus tax assumes the full variable target is also paid in the same Tax Year.</li>
              <li>A mid-year joiner’s tax will differ, especially with salary from a previous employer.</li>
              <li>The CSV calculator accepts up to {CSV_MAX_ROWS} rows. This is a demo, not payroll software.</li>
            </ul>
          </section>
          <section aria-labelledby="enquiry-heading" className="space-y-3">
            <h2 id="enquiry-heading" className="text-lg font-semibold text-foreground">Business enquiry</h2>
            <p className="text-sm text-foreground-secondary">
              To discuss a recruiter pilot, email us. The button opens your email app with a draft; nothing is sent until
              you send it. Do not include candidate details.
            </p>
            <BusinessInquiryLink
              email={contactEmail}
              placement="business_footer"
              topic="recruiter"
              className="inline-flex min-h-11 items-center rounded-lg border border-border-strong px-4 text-sm font-medium text-foreground hover:bg-surface-subtle"
            >
              Email a business enquiry
            </BusinessInquiryLink>
          </section>
        </>
      }
    >
      <RecruiterDemoClient />
    </ToolPageShell>
  );
}
