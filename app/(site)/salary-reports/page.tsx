import Link from "next/link";
import { PrintableReport } from "@/components/reports/PrintableReport";
import { ReportDocument } from "@/components/reports/ReportDocument";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { getOfferReviewCtaState, OFFER_REVIEW_COPY } from "@/lib/monetization/offer-review";
import {
  CATALOGUE_AVAILABILITY_LABEL,
  PAID_CHECKOUT_NOTICE,
  REPORT_CATALOGUE,
  type CatalogueItem,
} from "@/lib/reports/catalogue";
import { buildSampleReports } from "@/lib/reports/examples";
import { formatReportValue } from "@/lib/reports/model";
import { ROUTES } from "@/lib/routes";
import { toolMetadata } from "@/lib/tools/metadata";
import { TOOLS_REVIEWED_ISO } from "@/lib/tools/registry";

export const metadata = toolMetadata("salaryReports");

const linkClass = "inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-2";

function CatalogueAction({ item }: { item: CatalogueItem }) {
  if (item.id === "free") {
    return <Link href={ROUTES.calculators} className={linkClass}>Open the calculators</Link>;
  }
  if (item.id === "personalised-review") {
    const state = getOfferReviewCtaState();
    if (!state.visible) {
      return <p className="text-sm text-foreground-muted">Booking is not open from this page at present.</p>;
    }
    if (!state.bookingOpen) {
      return (
        <p className="text-sm text-foreground-muted">
          {OFFER_REVIEW_COPY.capacityReachedLabel}. {OFFER_REVIEW_COPY.capacityReachedHint}
        </p>
      );
    }
    return (
      <div>
        <a href={state.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
          View the review service on Topmate
        </a>
        <p className="text-xs text-foreground-muted">
          {OFFER_REVIEW_COPY.pricePrimary} {OFFER_REVIEW_COPY.priceNote}. {OFFER_REVIEW_COPY.externalPaidNotice}
        </p>
      </div>
    );
  }
  if (item.id === "recruiter-pilot" || item.id === "business") {
    return <Link href={ROUTES.forBusinesses} className={linkClass}>Read about business enquiries</Link>;
  }
  return null;
}

export default function SalaryReportsPage() {
  const reports = buildSampleReports(TOOLS_REVIEWED_ISO);

  return (
    <ToolPageShell
      toolId="salaryReports"
      ruleLabel="Sample figures use Tax Year 2026–27 rules"
      content={
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">What a report contains</h2>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              Each report has a cover title, report date, calculation version, tax year, the inputs used, a summary,
              detail tables, comparison bars, assumptions, a checklist, limitations, sources and a support contact.
              The samples are built by the same calculation engines as the free tools, using invented figures.
            </p>
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Worked example in the samples</h2>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              The salary breakdown sample starts from an illustrative CTC of ₹18,00,000 that includes ₹1,80,000 of
              target variable pay. Its estimated monthly take-home from fixed pay is{" "}
              <strong>{formatReportValue(reports[0].summary[0].value)}</strong>, under the new regime with Basic assumed at 40% of CTC
              and employee PF limited to the statutory wage ceiling.
            </p>
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Limits</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>Reports are estimates, not tax filing, legal or financial advice.</li>
              <li>Payroll policy and your offer letter override any modelled figure.</li>
              <li>No market salary data or percentiles are included.</li>
            </ul>
          </section>
        </>
      }
      faq={[
        {
          question: "Can I buy a report now?",
          answer: "No. Paid checkout is not open and SalaryExit cannot take payment for reports. The listed prices are proposed.",
        },
        {
          question: "How do I save a sample as PDF?",
          answer: "Choose “Download PDF” above a sample to get an A4 file made in your browser. “Print / save as PDF” opens your browser’s print window instead.",
        },
        {
          question: "Are the sample figures real?",
          answer: "No. Every figure in the samples is fictional and labelled “Illustrative”.",
        },
        {
          question: "Do the free calculators stay free?",
          answer: "The core calculators are free to use and do not need a login.",
        },
      ]}
    >
      <p className="rounded-xl border border-border-strong bg-warning-bg p-4 text-sm font-medium text-warning">
        {PAID_CHECKOUT_NOTICE}
      </p>

      <section aria-labelledby="samples-heading" className="space-y-6">
        <div>
          <h2 id="samples-heading" className="text-lg font-semibold text-foreground">Sample reports</h2>
          <p className="text-sm text-foreground-secondary">Illustrative — all figures are fictional.</p>
        </div>
        {reports.map((report, index) => (
          <PrintableReport
            key={report.type}
            reportType={report.type}
            tool="salary-reports"
            heading={`Sample: ${report.title.toLowerCase()}`}
            defaultOpen={index === 0}
            download={report}
          >
            <ReportDocument report={report} />
          </PrintableReport>
        ))}
      </section>

      <section aria-labelledby="catalogue-heading" className="space-y-3">
        <h2 id="catalogue-heading" className="text-lg font-semibold text-foreground">Proposed catalogue</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {REPORT_CATALOGUE.map((item) => (
            <li key={item.id} className="min-w-0 rounded-xl border border-border bg-surface p-4">
              <h3 className="text-sm font-semibold text-foreground">{item.name}</h3>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">{item.priceLabel}</p>
              <p className="mt-1 text-xs font-medium text-foreground-secondary">
                {CATALOGUE_AVAILABILITY_LABEL[item.availability]}
              </p>
              <p className="mt-2 text-sm text-foreground-secondary">{item.description}</p>
              <CatalogueAction item={item} />
            </li>
          ))}
        </ul>
      </section>
    </ToolPageShell>
  );
}
