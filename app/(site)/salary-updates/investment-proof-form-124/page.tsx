import Link from "next/link";
import { Form124Checklist } from "@/components/salary-updates/Form124Checklist";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import {
  HRA_50_PERCENT_CITIES,
  NEW_REGIME_ALLOWED,
  NEW_REGIME_NOT_ALLOWED,
  OLD_REGIME_CLAIMS,
} from "@/lib/financial/job-switch/form124";
import { ROUTES } from "@/lib/routes";
import { toolMetadata } from "@/lib/tools/metadata";
import type { FaqItem } from "@/types/faq";

export const metadata = toolMetadata("investmentProof");

const OFFICIAL_FORM = "https://www.incometaxindia.gov.in/documents/20117/16508534/form-no-124.pdf";

// FORM-124-2627
const FAQ: FaqItem[] = [
  {
    question: "Is Form 124 needed for the standard deduction?",
    answer: "No. The Department’s FAQ says the standard deduction is allowed without any declaration or proof.",
  },
  {
    question: "What happens if I do not submit it?",
    answer:
      "The employer deducts TDS without the benefit of the claims you did not give. Ask payroll for its cut-off date, which is usually set by the employer.",
  },
  {
    question: "When is the landlord’s PAN needed?",
    answer:
      "When the rent paid for the Tax Year is more than ₹1,00,000. Aadhaar is not mandatory unless the employer specifically asks for it.",
  },
  {
    question: "I changed jobs. Is Form 124 enough?",
    answer:
      "No. Form 124 is for claims. Salary and TDS from the previous employer go to the current employer on Form 122.",
  },
];

const SOURCES = [
  { label: "Official Form 124 (PDF)", url: OFFICIAL_FORM, note: "Official" },
  { label: "Form 124 guidance note", url: "https://www.incometaxindia.gov.in/documents/d/guest/fn-124", note: "Official" },
  { label: "Form 124 FAQs", url: "https://www.incometaxindia.gov.in/documents/d/guest/form-124-faqs", note: "Official" },
  {
    label: "Income-tax Act, 2025 (sections 22, 123 to 154, 202)",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf",
    note: "Official",
  },
  {
    label: "Income-tax Rules, 2026 (rules 205, 278, 279)",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/en-notified-it-rules-2026-20-03-2026-pdf",
    note: "Official",
  },
];

function Explanation() {
  return (
    <>
      <section aria-labelledby="what-heading" className="space-y-3">
        <h2 id="what-heading" className="text-lg font-semibold text-foreground">What Form 124 is</h2>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          Form 124 (earlier Form 12BB) is the statement of claims and evidence you give your employer under section 392(5)(b)
          and rule 205. It covers house rent allowance, leave travel concession, interest on borrowing for a home and Chapter
          VIII deductions. Get the{" "}
          <a href={OFFICIAL_FORM} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            official form (PDF)
          </a>
          .
        </p>
      </section>

      <section aria-labelledby="old-heading" className="space-y-3">
        <h2 id="old-heading" className="text-lg font-semibold text-foreground">Old-regime claims and limits</h2>
        <dl className="space-y-3">
          {OLD_REGIME_CLAIMS.map((claim) => (
            <div key={claim.id}>
              <dt className="text-sm font-semibold text-foreground">{claim.label}</dt>
              <dd className="text-sm leading-relaxed text-foreground-secondary">{claim.limit}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          The 50% HRA limit applies in {HRA_50_PERCENT_CITIES.join(", ")} from Tax Year 2026–27. Everywhere else it is 40%.
          The{" "}
          <Link href={ROUTES.hraCalculator} className="underline underline-offset-2">
            HRA calculator
          </Link>{" "}
          estimates the exempt amount.
        </p>
      </section>

      <section aria-labelledby="new-heading" className="space-y-3">
        <h2 id="new-heading" className="text-lg font-semibold text-foreground">What the new regime does not allow</h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          {NEW_REGIME_NOT_ALLOWED.map((x) => <li key={x}>{x}</li>)}
        </ul>
        <p className="text-sm font-semibold text-foreground">Still allowed</p>
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          {NEW_REGIME_ALLOWED.map((x) => <li key={x}>{x}</li>)}
        </ul>
        <p className="text-sm text-foreground-secondary">
          Compare both on your own figures with the{" "}
          <Link href={ROUTES.oldVsNewTaxRegimeCalculator} className="underline underline-offset-2">
            old vs new regime calculator
          </Link>
          .
        </p>
      </section>
    </>
  );
}

export default function InvestmentProofPage() {
  return (
    <ToolPageShell
      toolId="investmentProof"
      ruleLabel="Tax Year 2026–27 rules"
      content={<Explanation />}
      faq={FAQ}
      sources={SOURCES}
    >
      <Form124Checklist />
    </ToolPageShell>
  );
}
