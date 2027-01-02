import Link from "next/link";
import { JobSwitchCalculator } from "@/components/job-switch/JobSwitchCalculator";
import { CompareTable } from "@/components/tools/fields";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { computeJobSwitch } from "@/lib/financial/job-switch/engine";
import { EXAMPLE_FORM, parseJobSwitchForm } from "@/lib/financial/job-switch/form";
import { formatInr } from "@/lib/format-inr";
import { ROUTES } from "@/lib/routes";
import { toolMetadata } from "@/lib/tools/metadata";
import type { FaqItem } from "@/types/faq";

export const metadata = toolMetadata("jobSwitchTax");

const FAQ: FaqItem[] = [
  {
    question: "Why is there a tax shortfall after changing jobs?",
    answer:
      "Each employer deducts TDS on the salary it knows about. If each one gives you the standard deduction, starts from the nil slab and applies the rebate, the deductions add up to less than the tax on your total salary.",
  },
  {
    question: "I will have two Form 16s. What does that mean now?",
    answer:
      "From Tax Year 2026–27 the salary TDS certificate is Form 130 (earlier Form 16). Each employer issues its own. Your return combines the salary from all of them, and the standard deduction applies once.",
  },
  {
    question: "Is it mandatory to tell my new employer about my previous salary?",
    answer:
      "The Income Tax Department’s Form 122 FAQ says it is not mandatory, but it helps the employer deduct the correct tax. If you do not declare it, you still have to include all salary in your return and pay any balance.",
  },
  {
    question: "Can a declaration reduce my TDS?",
    answer:
      "Salary from another employer cannot reduce the TDS on your current salary. Under section 392(4)(b), only a house property loss and credit for TDS or TCS can reduce it.",
  },
  {
    question: "Are my salary figures saved or sent anywhere?",
    answer: "No. The calculation and the checklist are made in your browser. Figures are not put in the link or sent to analytics.",
  },
];

const SOURCES = [
  {
    label: "Income-tax Act, 2025 (sections 19, 156, 202, 392)",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf",
    note: "Official",
  },
  { label: "Income Tax Department: tax rates", url: "https://wm.incometaxindia.gov.in/w/%E2%80%8Btax-rates-2", note: "Official" },
  { label: "Form 122 guidance note", url: "https://www.incometaxindia.gov.in/documents/d/guest/fn-122", note: "Official" },
  { label: "Form 122 FAQs", url: "https://www.incometaxindia.gov.in/documents/d/guest/form-122-faqs", note: "Official" },
  {
    label: "Income-tax Rules, 2026 (rules 204 and 215)",
    url: "https://www.incometaxindia.gov.in/documents/d/guest/en-notified-it-rules-2026-20-03-2026-pdf",
    note: "Official",
  },
];

function WorkedExample() {
  const parsed = parseJobSwitchForm(EXAMPLE_FORM);
  if (!parsed.ok) return null;
  const outcome = computeJobSwitch(parsed.input);
  if (!outcome.ok) return null;
  const { result } = outcome;
  const { selected } = result;
  const money = (v: number) => formatInr(Math.round(v));
  return (
    <section aria-labelledby="job-switch-example-heading" className="space-y-3">
      <h2 id="job-switch-example-heading" className="text-lg font-semibold text-foreground">
        Worked example: two employers, no TDS, a real shortfall (illustrative)
      </h2>
      <p className="text-sm leading-relaxed text-foreground-secondary">
        A fictional employee earns {money(result.previousSalary)} from April to August 2026, then joins a new employer on 1
        September at ₹1,50,000 a month, {money(result.currentSalary)} by March. New regime, no other income. Neither payroll
        deducts anything, because each salary on its own falls within the rebate. Together they do not.
      </p>
      <CompareTable
        caption="Illustrative two-employer tax, new regime"
        columns={["Taxable", "Tax"]}
        rows={[
          ...selected.separate.rows.map((r) => ({
            label: `${r.label} alone`,
            values: [money(r.taxableIncome), money(r.tax)],
          })),
          { label: "Both together", values: [money(selected.taxableIncome), money(selected.liability)] },
        ]}
      />
      <p className="text-sm leading-relaxed text-foreground-secondary">
        The combined taxable income is {money(result.grossSalary)} less one standard deduction of{" "}
        {money(selected.standardDeduction)}. With {result.remainingMonths} payroll months left after December, covering{" "}
        {money(selected.liability)} needs about {money(selected.requiredMonthlyTds ?? 0)} of TDS a month.
      </p>
    </section>
  );
}

function Explanation() {
  return (
    <>
      <section aria-labelledby="job-switch-method-heading" className="space-y-3">
        <h2 id="job-switch-method-heading" className="text-lg font-semibold text-foreground">
          How the two-employer tax calculation works
        </h2>
        <ol className="list-inside list-decimal space-y-1 text-sm text-foreground-secondary">
          <li>Add taxable salary, settlement amounts and joining bonus from every employer for April 2026 to March 2027.</li>
          <li>Apply one standard deduction: ₹75,000 in the new regime or ₹50,000 in the old.</li>
          <li>Apply slabs, rebate with marginal relief, any surcharge and 4% cess once, on total income.</li>
          <li>Subtract TDS and TCS already deducted and the TDS still expected.</li>
          <li>Spread any amount still to be deducted over the payroll months left.</li>
        </ol>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          Under section 392 your current employer takes into account the previous employer salary you declare on{" "}
          <Link href={ROUTES.previousEmployerDeclaration} className="underline underline-offset-2">
            Form 122 (earlier Forms 12B and 12BAA)
          </Link>{" "}
          and may adjust a shortfall or excess in later payrolls.
        </p>
      </section>

      <WorkedExample />

      <section aria-labelledby="job-switch-limits-heading" className="space-y-3">
        <h2 id="job-switch-limits-heading" className="text-lg font-semibold text-foreground">
          What is not covered
        </h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          <li>Resident individuals only. Old-regime senior-citizen slabs and non-resident tax are not modelled.</li>
          <li>Capital gains, crypto, lottery, business, let-out property and foreign income are not calculated.</li>
          <li>Two jobs held at the same time are not supported.</li>
          <li>Gratuity, leave encashment and other exempt limits are not computed: enter only the taxable part.</li>
          <li>Employer NPS deduction, interest for late payment and advance-tax rules are not calculated.</li>
          <li>Payroll rounding and timing differ, so payslips can show different amounts.</li>
        </ul>
        <p className="text-sm text-foreground-secondary">
          To check the settlement itself, use the{" "}
          <Link href={ROUTES.finalSettlementCalculator} className="underline underline-offset-2">
            final settlement calculator
          </Link>
          . For claims to submit at the new job, see the{" "}
          <Link href={ROUTES.investmentProofChecklist} className="underline underline-offset-2">
            Form 124 checklist
          </Link>
          .
        </p>
      </section>
    </>
  );
}

export default function JobSwitchTaxCalculatorPage() {
  return (
    <ToolPageShell
      toolId="jobSwitchTax"
      ruleLabel="Tax Year 2026–27 rules"
      content={<Explanation />}
      faq={FAQ}
      sources={SOURCES}
    >
      <JobSwitchCalculator />
    </ToolPageShell>
  );
}
