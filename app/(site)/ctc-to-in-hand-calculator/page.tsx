import { Suspense } from "react";
import { CtcToInHandCalculatorClient } from "@/components/calculators/clients/CtcToInHandCalculatorClient";
import { CtcToInHandCalculatorFromQuery } from "@/components/calculators/clients/CtcToInHandCalculatorFromQuery";
import { AffiliateCta } from "@/components/monetization/AffiliateCta";
import { CollapsibleArticleSection } from "@/components/content/CollapsibleArticleSection";
import { calculatorMetadata } from "@/lib/calculator-metadata";

export const metadata = calculatorMetadata("ctcToInHand");

export default function CtcToInHandCalculatorPage() {
  return (
    <>
      <Suspense fallback={<CtcToInHandCalculatorClient />}>
        <CtcToInHandCalculatorFromQuery />
      </Suspense>
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
        <AffiliateCta context="investing" />
      </div>
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-10 sm:px-6">
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">
            CTC, gross salary, and in-hand: what each term actually means
          </h2>
          <p className="text-foreground-secondary">
            <strong>CTC (Cost to Company)</strong> is everything your employer spends on your employment: your
            gross salary, the employer&apos;s share of provident fund, gratuity accrual, and insurance premiums.
            It is a cost figure for the company, not an income figure for you.
          </p>
          <p className="text-foreground-secondary">
            <strong>Gross salary</strong> is CTC minus employer contributions. This is the taxable earnings
            base your income-tax liability is computed on. It is what HR uses when they say &quot;your salary
            is ₹12 LPA&quot; — but it is still not what lands in your account.
          </p>
          <p className="text-foreground-secondary">
            <strong>Net / in-hand / take-home</strong> is gross minus four statutory deductions: income tax
            (TDS), employee share of provident fund (PF), professional tax, and — for some employees — ESI.
            This is the number that matters for budgeting.
          </p>
        </section>

        <CollapsibleArticleSection title="The four deductions that shrink your gross salary">
          <ul className="list-inside list-disc space-y-3 text-foreground-secondary">
            <li>
              <strong>Income tax (TDS):</strong> Your employer deducts tax at source monthly, spreading the
              annual liability across 12 instalments. The amount depends on your declared regime (old or new),
              investment proofs you submit, and HRA claims. At higher salaries it is usually the largest single deduction; in the new regime a salary-only gross up to ₹12.75 lakh has no income tax.
            </li>
            <li>
              <strong>Employee PF (provident fund):</strong> Mandatory at 12% of PF wage. SalaryExit models
              either statutory-capped PF using the current ₹25,000 ceiling, or actual/full Basic+DA PF where
              applicable to the member&apos;s contribution arrangement. Actual treatment depends on applicable
              EPFO rules and payroll arrangement. On a ₹12 LPA gross with Basic at 50%, full-Basic PF is
              ₹6,000/month; statutory-capped PF is ₹3,000/month.
            </li>
            <li>
              <strong>Professional tax:</strong> A state levy, capped by the Constitution at ₹2,500 a year. Rates and salary thresholds differ by state, and some do not levy it at all (for example Delhi and Haryana).
            </li>
            <li>
              <strong>ESI (Employee State Insurance):</strong> Applicable only if gross salary is ₹21,000/month
              or below — 0.75% of gross. Above that threshold, ESI does not apply.
            </li>
          </ul>
        </CollapsibleArticleSection>

        <CollapsibleArticleSection title="Why the old and new tax regime produce different in-hand amounts">
          <p className="text-foreground-secondary">
            Under the <strong>new tax regime</strong> (the default since FY 2023-24), the slabs are lower
            but most deductions are not available. Standard deduction is ₹75,000. No 80C, no HRA exemption,
            no home loan interest deduction.
          </p>
          <p className="text-foreground-secondary">
            Under the <strong>old tax regime</strong>, slabs are higher but you can claim Section 123 (earlier 80C, up to ₹1.5 lakh), HRA exemption (if renting), home loan interest, and several other deductions. The old regime saves tax only when deductions beyond its ₹50,000 standard deduction pass a break-even of about ₹5.4 lakh at ₹15 LPA and ₹8 lakh at ₹25 LPA and above.
          </p>
          <p className="text-foreground-secondary">
            With no large deduction claims, the new regime typically gives a higher or equal in-hand figure. Above ₹20 LPA the old regime needs about ₹7–8 lakh of deductions to match it, so check with your own figures.
          </p>
        </CollapsibleArticleSection>

        <CollapsibleArticleSection title="Why your payslip may not match this calculator's output">
          <p className="text-foreground-secondary">
            This calculator computes an estimate from financial-year slabs and statutory rules. Your
            employer&apos;s payroll system may differ in three specific ways:
          </p>
          <ul className="list-inside list-disc space-y-2 text-foreground-secondary">
            <li>
              <strong>PF wage definition:</strong> SalaryExit models either statutory-capped PF at the
              current ₹25,000 ceiling (lower deduction) or actual/full Basic+DA PF where that arrangement
              applies (higher deduction). Actual treatment depends on applicable EPFO rules and payroll
              arrangement. This single difference can change monthly in-hand by ₹1,000–3,000.
            </li>
            <li>
              <strong>TDS timing:</strong> Employers smooth TDS over the year but often recalibrate in
              Q3/Q4 after you submit investment declarations. January–March payslips may show higher
              deductions to recover under-withheld tax from earlier months.
            </li>
            <li>
              <strong>Variable pay:</strong> Bonus, performance pay, and quarterly components are usually
              excluded from the base monthly gross calculation.
            </li>
          </ul>
        </CollapsibleArticleSection>
      </div>
    </>
  );
}
