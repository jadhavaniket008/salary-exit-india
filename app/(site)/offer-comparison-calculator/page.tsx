import { OfferComparisonCalculatorClient } from "@/components/calculators/clients/OfferComparisonCalculatorClient";
import { AffiliateCta } from "@/components/monetization/AffiliateCta";
import { NextStepLinks } from "@/components/content/NextStepLinks";
import { calculatorMetadata } from "@/lib/calculator-metadata";
import Link from "next/link";
import { ROUTES } from "@/lib/routes";
import { OFFER_EXAMPLE, firstYearGrossCash, recurringGrossCash } from "@/lib/content/offer-comparison-example";

export const metadata = calculatorMetadata("offerComparison");

export default function OfferComparisonCalculatorPage() {
  return (
    <>
      <OfferComparisonCalculatorClient />
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
        <NextStepLinks
          links={[
            { href: ROUTES.reverseSalaryCalculator, label: "What CTC do you need for a target in-hand?" },
            { href: ROUTES.salaryNegotiation, label: "Prepare a negotiation with those numbers" },
            { href: ROUTES.salaryCityComparison, label: "Is the offer in a different city?" },
          ]}
        />
      </div>
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-10 sm:px-6">
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">
            Why comparing CTC numbers is the wrong starting point
          </h2>
          <p className="text-foreground-secondary">
            The most common mistake in evaluating a job offer is leading with CTC. A ₹20 LPA offer
            from Company A vs ₹18 LPA from Company B looks like a clear winner for A. But the
            comparison collapses when you account for the actual variables: PF wage definitions
            (Company A may use full Basic, increasing your PF deduction), professional tax
            differences (different cities), regime eligibility, and whether the CTC definition
            includes gratuity accrual.
          </p>
          <p className="text-foreground-secondary">
            For monthly budgeting, focus on <strong>net in-hand salary</strong>.
            Estimate monthly in-hand separately for each offer with the CTC-to-in-hand calculator
            or comparable payroll estimates. Enter those figures above to rank the offers; this
            comparison tool does not calculate in-hand from CTC.
          </p>
        </section>

        <section className="space-y-4" aria-labelledby="offer-cash-example">
          <h2 id="offer-cash-example" className="text-xl font-semibold text-foreground">
            Worked example: ₹20 lakh CTC or ₹19 lakh CTC?
          </h2>
          <p className="text-foreground-secondary">
            These fictional offers have different salary structures. The figures below are annual amounts
            in lakh rupees, not monthly take-home pay.
          </p>
          <table className="w-full text-left text-sm text-foreground-secondary">
            <caption className="pb-2 text-left font-medium text-foreground">Offer letter breakdown (₹ lakh)</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-2 pr-2">Component</th>
                <th scope="col" className="py-2 pr-2 text-right">Offer A</th>
                <th scope="col" className="py-2 text-right">Offer B</th>
              </tr>
            </thead>
            <tbody>
              {([
                ["Annual CTC", "ctc"],
                ["Recurring fixed gross", "fixedGross"],
                ["Target variable", "targetVariable"],
                ["One-time joining bonus", "joiningBonus"],
                ["Employer-side costs", "employerCosts"],
              ] as const).map(([label, key]) => (
                <tr key={key} className="border-b border-border/50">
                  <th scope="row" className="py-2 pr-2 font-normal">{label}</th>
                  <td className="py-2 pr-2 text-right tabular-nums">{OFFER_EXAMPLE.a[key]}</td>
                  <td className="py-2 text-right tabular-nums">{OFFER_EXAMPLE.b[key]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-foreground-secondary">
            Offer B has ₹2 lakh more recurring fixed gross per year (about ₹16,667/month before tax
            and employee deductions). Offer A has a joining bonus and more variable pay at risk.
          </p>
          <table className="w-full text-left text-sm text-foreground-secondary">
            <caption className="pb-2 text-left font-medium text-foreground">
              First-year gross cash at different variable payouts (₹ lakh)
            </caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-2 pr-2">Target paid</th>
                <th scope="col" className="py-2 pr-2 text-right">Offer A</th>
                <th scope="col" className="py-2 text-right">Offer B</th>
              </tr>
            </thead>
            <tbody>
              {([0, 50, 100] as const).map((percent) => (
                <tr key={percent} className="border-b border-border/50">
                  <th scope="row" className="py-2 pr-2 font-normal">{percent}%</th>
                  <td className="py-2 pr-2 text-right tabular-nums">{firstYearGrossCash(OFFER_EXAMPLE.a, percent)}</td>
                  <td className="py-2 text-right tabular-nums">{firstYearGrossCash(OFFER_EXAMPLE.b, percent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-foreground-secondary">
            Assuming both offers pay the same percentage of their respective variable targets and A&apos;s joining
            bonus is paid and retained, A leads at full payout, they tie at 50%, and B leads at zero payout.
            Without the one-time bonus, at full target payout the recurring annual gross cash is ₹{recurringGrossCash(OFFER_EXAMPLE.a, 100)}L
            for A and ₹{recurringGrossCash(OFFER_EXAMPLE.b, 100)}L for B. This illustration excludes tax,
            employee deductions and employer-side costs from the cash figures.
          </p>
          <p className="text-foreground-secondary">
            Ask HR for recurring gross, the variable payout schedule and eligibility, and any bonus repayment clause.
            Then use the <Link href={ROUTES.ctcToInHandCalculator} className="underline">CTC-to-in-hand calculator</Link>{" "}
            with consistent assumptions for each offer. Enter those estimated monthly in-hand values in the free
            comparison above. Model any bonus payment separately; do not treat first-year gross cash as monthly take-home.
          </p>
          <p className="text-xs text-foreground-muted">Worked example updated 20 December 2026.</p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">
            Five dimensions of a complete offer comparison
          </h2>
          <ol className="list-inside list-decimal space-y-3 text-foreground-secondary">
            <li>
              <strong>Net in-hand monthly salary.</strong> Compute this for both offers using consistent
              assumptions (same regime, realistic PT, actual PF rule from the offer letter). This is
              the one number your rent and EMI care about.
            </li>
            <li>
              <strong>Non-cash benefits with real monetary value.</strong> Employer-paid health insurance
              (compare coverage amounts and family inclusion), food subsidy, transport reimbursement,
              and mobile/internet allowance. Value each using the actual terms and your expected usage.
            </li>
            <li>
              <strong>Variable pay: what percentage is at risk?</strong> A ₹20 LPA offer with 20%
              variable component means ₹4 LPA depends on targets being met. The remaining ₹16 LPA is non-variable CTC, not necessarily fixed gross or cash salary.
              Compare the actual fixed gross and employer-side costs across the offers.
            </li>
            <li>
              <strong>ESOPs and RSUs.</strong> Equity compensation should be valued conservatively.
              Vesting, exercise costs, tax and liquidity can affect realized value. Keep equity
              separate from guaranteed cash compensation.
            </li>
            <li>
              <strong>The commute cost in money and time.</strong> Estimate extra fares, fuel, parking and travel time using your actual routes and office days.
              Compare the resulting cost and time with the difference in take-home pay.
            </li>
          </ol>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">
            The career capital dimension: what doesn&apos;t show in the calculator
          </h2>
          <p className="text-foreground-secondary">
            A calculator can compare in-hand salary across two offers. It cannot compare what each
            job does to your future market value. Consider career development separately.
          </p>
          <p className="text-foreground-secondary">
            For example, a ₹15 LPA role with substantial ownership and a ₹18 LPA role with less
            ownership may offer different learning opportunities. The ₹3 LPA gap is known from
            these illustrative offers; future pay is uncertain and should not be treated as guaranteed.
          </p>
          <p className="text-foreground-secondary">
            Factors to assess qualitatively alongside the calculator:
          </p>
          <ul className="list-inside list-disc space-y-2 text-foreground-secondary">
            <li>Is the role hiring you for what you already know (extractive) or what you are trying to build (developmental)?</li>
            <li>What is the brand value of the company for your next job?</li>
            <li>What is the hiring team&apos;s track record — are former employees progressing in their careers?</li>
            <li>Does the role create portfolio work or outcomes you can point to?</li>
          </ul>
        </section>
      </div>
      <div className="mx-auto max-w-3xl px-4 pb-10 sm:px-6">
        <AffiliateCta context="investing" />
      </div>
    </>
  );
}
