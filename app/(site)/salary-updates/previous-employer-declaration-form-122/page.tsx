import Link from "next/link";
import { Form122Worksheet } from "@/components/salary-updates/Form122Worksheet";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { ROUTES } from "@/lib/routes";
import { toolMetadata } from "@/lib/tools/metadata";
import type { FaqItem } from "@/types/faq";

export const metadata = toolMetadata("previousEmployerDeclaration");

const OFFICIAL_FORM = "https://www.incometaxindia.gov.in/documents/20117/16508534/form-no-122.pdf";

// FORM-122-2627
const FAQ: FaqItem[] = [
  {
    question: "Is Form 122 mandatory?",
    answer:
      "The Income Tax Department’s FAQ says it is not mandatory by law, but it helps the employer deduct the correct tax. Without it you still have to report all salary in your return.",
  },
  {
    question: "When should I submit it?",
    answer:
      "As early as possible. The Department’s guidance note expects it no later than 31 March of the Tax Year, while its FAQ says no time limit is prescribed. Payroll can only adjust deductions that are still ahead, so earlier is better.",
  },
  {
    question: "Do I upload it on the income tax portal?",
    answer:
      "No. It goes to your employer, offline or through its payroll system. It is not uploaded to the portal or attached to your return.",
  },
  {
    question: "Which forms did it replace?",
    answer: "Form 122 replaces Forms 12B and 12BAA from Tax Year 2026–27.",
  },
];

const SOURCES = [
  { label: "Official Form 122 (PDF)", url: OFFICIAL_FORM, note: "Official" },
  { label: "Form 122 guidance note", url: "https://www.incometaxindia.gov.in/documents/d/guest/fn-122", note: "Official" },
  { label: "Form 122 FAQs", url: "https://www.incometaxindia.gov.in/documents/d/guest/form-122-faqs", note: "Official" },
  {
    label: "Income-tax Act, 2025 (section 392)",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf",
    note: "Official",
  },
  {
    label: "Income-tax Rules, 2026 (rule 204)",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/en-notified-it-rules-2026-20-03-2026-pdf",
    note: "Official",
  },
];

function Explanation() {
  return (
    <>
      <section aria-labelledby="what-heading" className="space-y-3">
        <h2 id="what-heading" className="text-lg font-semibold text-foreground">What Form 122 is</h2>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          Form 122 (earlier Forms 12B and 12BAA) is the declaration an employee gives the current employer under section
          392(4)(a) of the Income-tax Act, 2025 and rule 204, so that salary TDS can reflect income and tax elsewhere in the
          same Tax Year.
        </p>
        <h3 className="text-sm font-semibold text-foreground">Who can give it</h3>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          A salaried employee who had salary from another employer in the Tax Year, or who wants payroll to consider a house
          property loss, other income or TDS and TCS. It is not for people without salary income.
        </p>
      </section>

      <section aria-labelledby="particulars-heading" className="space-y-3">
        <h2 id="particulars-heading" className="text-lg font-semibold text-foreground">Particulars that go in it</h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          <li>Part A: your name, address, PAN, residential status and Tax Year.</li>
          <li>
            Part B, for each other employer: name, PAN and TAN; period of employment; salary excluding allowances and
            perquisites; taxable allowances; value of perquisites and provident fund accretion; section 123 amounts; and tax
            deducted.
          </li>
          <li>Part C: loss from house property, any other income (not a loss), and tax deducted or collected at source.</li>
          <li>Annexure to Part B: the break-up of perquisites and provident fund accretion.</li>
        </ul>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          Collect payslips, the settlement statement and the salary and TDS statement from your former employer. Perquisite
          values usually come from its perquisite statement (Form 123, or columns within Form 130 where salary is ₹1,50,000 or
          less). Salary declared from another employer cannot reduce the TDS on your current salary; only a house property
          loss and TDS or TCS credit can.
        </p>
        <p className="text-sm text-foreground-secondary">
          Get the{" "}
          <a href={OFFICIAL_FORM} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            official Form 122 (PDF)
          </a>
          , then check the effect with the{" "}
          <Link href={ROUTES.jobSwitchTaxCalculator} className="underline underline-offset-2">
            job switch tax calculator
          </Link>
          . Claims for HRA and deductions go on{" "}
          <Link href={ROUTES.investmentProofChecklist} className="underline underline-offset-2">
            Form 124
          </Link>
          , not on this form.
        </p>
      </section>
    </>
  );
}

export default function PreviousEmployerDeclarationPage() {
  return (
    <ToolPageShell
      toolId="previousEmployerDeclaration"
      ruleLabel="Tax Year 2026–27 rules"
      content={<Explanation />}
      faq={FAQ}
      sources={SOURCES}
    >
      <Form122Worksheet />
    </ToolPageShell>
  );
}
