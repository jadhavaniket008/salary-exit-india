import Link from "next/link";
import { Form16Reconciler } from "@/components/form16/Form16Reconciler";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { ROUTES } from "@/lib/routes";
import { toolMetadata } from "@/lib/tools/metadata";
import type { FaqItem } from "@/types/faq";

export const metadata = toolMetadata("form16Reconciliation");

const FAQ: FaqItem[] = [
  {
    question: "What is Form 130?",
    answer:
      "Form 130 is the salary TDS certificate under the Income-tax Rules, 2026. It replaces Form 16 for salary from 1 April 2026 (Tax Year 2026–27) and is due by 15 June 2027. It has Part A (employer and employee details), Part B (quarter-wise amounts and tax deducted) and Part C (salary and tax computation).",
  },
  {
    question: "Should I choose Form 16 or Form 130?",
    answer:
      "For salary paid up to March 2026 (FY 2025–26) employers issue Form 16. For salary from April 2026 they issue Form 130. Pick the one printed on your certificate.",
  },
  {
    question: "I changed jobs. Will I get two certificates?",
    answer:
      "Yes. Each employer issues Parts A and B of Form 130 for its own period. Part C can be issued by each employer or by the last one, at your option.",
  },
  {
    question: "Can my employer give me a Form 130 made in a spreadsheet or payroll software?",
    answer:
      "No. The Income Tax Department’s Form 130 FAQ says it must be downloaded from TRACES and signed. A certificate prepared any other way is not a valid Form 130.",
  },
  {
    question: "Is my certificate uploaded or saved?",
    answer:
      "No. You type the figures, the comparison runs in your browser, and nothing is stored, added to the link or sent to analytics. The checklist file is created on your device.",
  },
];

const SOURCES = [
  { label: "Form No. 130 (notified format)", url: "https://www.incometaxindia.gov.in/documents/20117/16508534/form-no-130.pdf", note: "Official" },
  { label: "Form 130 FAQs: parts, replacement of Form 16, issue and correction", url: "https://www.incometaxindia.gov.in/documents/d/guest/form-130-faqs", note: "Official" },
  { label: "Income-tax Rules, 2026 (rule 215)", url: "https://www.incometaxindia.gov.in/documents/d/guest/en-notified-it-rules-2026-20-03-2026-pdf", note: "Official" },
  { label: "Transition FAQs: Form 16 for FY 2025–26, Form 130 from Tax Year 2026–27", url: "https://www.incometaxindia.gov.in/documents/d/guest/faqs-on-interplay-and-transition-pdf", note: "Official" },
  { label: "Income-tax Act, 2025 (sections 19, 156, 202, 392)", url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf", note: "Official" },
  { label: "Salaried individuals: rates for AY 2026–27", url: "https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1", note: "Official" },
];

function Explanation() {
  return (
    <>
      <section aria-labelledby="recon-method-heading" className="space-y-3">
        <h2 id="recon-method-heading" className="text-lg font-semibold text-foreground">
          What gets compared
        </h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          <li>Certificate against payslips: gross salary, professional tax, PF, employer NPS and TDS.</li>
          <li>Certificate against previous employer figures: salary and TDS.</li>
          <li>Certificate against itself: whether income, tax and net tax add up.</li>
          <li>Your full year: all salary, one standard deduction, tax once, less all TDS.</li>
        </ul>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          A difference is a question to ask, not proof of a mistake. Differences up to ₹10 are treated as rounding. To
          understand each part of the certificate, read{" "}
          <Link href={`${ROUTES.taxGuides}/how-to-read-form-16`} className="underline underline-offset-2">
            how to read Form 16
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="recon-limits-heading" className="space-y-3">
        <h2 id="recon-limits-heading" className="text-lg font-semibold text-foreground">
          What is not covered
        </h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          <li>You type the figures. The tool does not read certificate files.</li>
          <li>HRA and leave travel amounts, perquisite values and proof eligibility are not verified.</li>
          <li>Employer NPS percentage limits, donations and other individual deduction limits are not applied.</li>
          <li>Resident individuals only. Old-regime slabs use the age band you select (under 60, 60–79, or 80+).</li>
          <li>Capital gains and other special-rate income, and interest on unpaid tax, are not calculated.</li>
          <li>Part C for specified senior citizens (pension and bank interest) is not covered.</li>
        </ul>
      </section>
    </>
  );
}

export default function Form16ReconciliationPage() {
  return (
    <ToolPageShell
      toolId="form16Reconciliation"
      ruleLabel="Tax Year 2026–27 and FY 2025–26 rules"
      content={<Explanation />}
      faq={FAQ}
      sources={SOURCES}
    >
      <Form16Reconciler />
    </ToolPageShell>
  );
}
