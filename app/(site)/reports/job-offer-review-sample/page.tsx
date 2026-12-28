import type { Metadata } from "next";
import { Container, Section } from "@/components/ui";
import { OfferReviewSampleActions, OfferReviewSampleView } from "@/components/monetization/OfferReviewSampleActions";
import { OFFER_EXAMPLE, firstYearGrossCash, recurringGrossCash } from "@/lib/content/offer-comparison-example";
import { ROUTES } from "@/lib/routes";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "Sample Job Offer Review",
    description: "See a fictional written job offer review comparing fixed pay, variable pay, bonus risks and questions to ask HR before accepting an offer.",
  }, { canonicalPath: ROUTES.offerReviewSampleReport }),
  robots: { index: false, follow: true },
};

const { a, b } = OFFER_EXAMPLE;
const inr = (amount: number) => "₹" + Math.round(amount).toLocaleString("en-IN");
const lakh = (amount: number) => `₹${amount}L`;
const monthly = (annualLakh: number) => inr(annualLakh * 100_000 / 12);

const breakdownRows = [
  ["Headline annual CTC", lakh(a.ctc), lakh(b.ctc)],
  ["Recurring fixed gross pay", lakh(a.fixedGross), lakh(b.fixedGross)],
  ["Target variable pay", lakh(a.targetVariable), lakh(b.targetVariable)],
  ["One-time joining bonus", lakh(a.joiningBonus), lakh(b.joiningBonus)],
  ["Employer costs in CTC", lakh(a.employerCosts), lakh(b.employerCosts)],
  ["Monthly fixed gross", monthly(a.fixedGross), monthly(b.fixedGross)],
];

const scenarioRows = [
  ["No variable; no joining bonus paid", lakh(recurringGrossCash(a, 0)), lakh(recurringGrossCash(b, 0))],
  ["50% variable; joining bonus paid and retained", lakh(firstYearGrossCash(a, 50)), lakh(firstYearGrossCash(b, 50))],
  ["100% variable; joining bonus paid and retained", lakh(firstYearGrossCash(a, 100)), lakh(firstYearGrossCash(b, 100))],
  ["Year 2: 100% variable; no repeat bonus", lakh(recurringGrossCash(a, 100)), lakh(recurringGrossCash(b, 100))],
];

function ComparisonTable({ caption, rows }: { caption: string; rows: string[][] }) {
  return (
    <table className="w-full table-fixed border-collapse text-left text-sm text-foreground">
      <caption className="sr-only">{caption}</caption>
      <thead className="border-b border-border text-foreground-secondary">
        <tr>
          <th scope="col" className="w-[44%] px-2 py-3 font-medium sm:px-4">Component</th>
          <th scope="col" className="w-[28%] px-2 py-3 text-right font-semibold sm:px-4">Offer A</th>
          <th scope="col" className="w-[28%] px-2 py-3 text-right font-semibold sm:px-4">Offer B</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, av, bv]) => (
          <tr key={label} className="border-b border-border last:border-0">
            <th scope="row" className="px-2 py-3 font-medium text-foreground-secondary sm:px-4">{label}</th>
            <td className="px-1 py-3 text-right text-xs tabular-nums sm:px-4 sm:text-sm">{av}</td>
            <td className="px-1 py-3 text-right text-xs tabular-nums sm:px-4 sm:text-sm">{bv}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const heading = "text-xl font-semibold tracking-tight text-foreground";
const body = "text-sm leading-relaxed text-foreground-secondary";

export default function OfferReviewSamplePage() {
  return (
    <Section className="pt-8 sm:pt-12">
      <OfferReviewSampleView />
      <Container className="max-w-3xl space-y-8">
        <header className="space-y-3">
          <p className="text-sm font-medium text-foreground-secondary">SalaryExit India · Fictional sample report</p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Job Offer Review: ₹20 LPA vs ₹19 LPA</h1>
          <p className={body}>See the kind of written analysis you can expect before purchasing a personalized review. This is an illustrative example, not a real customer report, testimonial or actual take-home estimate.</p>
        </header>
        <section aria-labelledby="summary" className="space-y-3 rounded-xl border border-border p-5 sm:p-6">
          <h2 id="summary" className={heading}>Decision summary</h2>
          <p className="text-lg font-semibold text-foreground">Offer B provides {monthly(b.fixedGross - a.fixedGross)} more in monthly fixed gross pay.</p>
          <p className={body}>Despite the lower headline CTC, Offer B has {lakh(b.fixedGross - a.fixedGross)} more recurring fixed gross pay annually. Offer A can pay more in the first year if its bonus and variable pay are fully paid, but has more payout uncertainty.</p>
          <p className={body}>If stable recurring cash flow is your priority, Offer B looks stronger under these assumptions. Confirm the written terms, work location, benefits and role fit before deciding.</p>
        </section>
        <section aria-labelledby="breakdown" className="space-y-3">
          <h2 id="breakdown" className={heading}>1. What the offers actually contain</h2>
          <p className={body}>Amounts in lakh rupees per year unless marked monthly. Fixed gross is before tax and employee deductions; employer costs are included in CTC but excluded from cash pay.</p>
          <div className="rounded-xl border border-border">
            <ComparisonTable caption="Fictional compensation breakdown" rows={breakdownRows} />
          </div>
        </section>
        <section aria-labelledby="scenarios" className="space-y-3">
          <h2 id="scenarios" className={heading}>2. Gross cash payout scenarios</h2>
          <p className={body}>These are three illustrative first-year outcomes plus a recurring-year comparison. Neither variable pay nor a joining bonus should be treated as guaranteed.</p>
          <div className="rounded-xl border border-border">
            <ComparisonTable caption="Annual gross cash before tax and employee deductions" rows={scenarioRows} />
          </div>
          <p className={body}>Assumes the same location, working arrangement and benefits, no salary hike and unchanged variable targets. No tax or take-home calculation is shown because the salary structure, PF, deductions and tax inputs are missing.</p>
        </section>
        <section aria-labelledby="questions" className="space-y-3">
          <h2 id="questions" className={heading}>3. Questions to ask HR</h2>
          <ul className={`list-disc space-y-2 pl-5 ${body}`}>
            <li>Can you provide a written breakdown of fixed gross pay, employer contributions and deductions?</li>
            <li>What determines variable payout, what is the payment schedule, and is any amount guaranteed?</li>
            <li>When is the joining bonus paid, and what repayment or clawback conditions apply?</li>
            <li>What are the notice period, work location, commute, work arrangement and benefit differences?</li>
            <li>Can you confirm the final compensation structure and all conditions in writing?</li>
          </ul>
        </section>
        <section aria-labelledby="scope" className="space-y-3">
          <h2 id="scope" className={heading}>What a personalized review includes</h2>
          <ul className={`list-disc space-y-2 pl-5 ${body}`}>
            <li>Written comparison of up to two job offers, including a fixed/variable breakdown and up to three illustrative payout scenarios.</li>
            <li>Estimated take-home where sufficient inputs are provided, with assumptions and limitations explained.</li>
            <li>Practical HR questions and one follow-up for corrections; written delivery within 48 hours.</li>
            <li>No call required. Use anonymized figures; do not share credentials, identity documents or unredacted offer letters.</li>
          </ul>
          <p className={body}>Educational decision support, not tax, legal or investment advice. No negotiation result, payout or hiring outcome is guaranteed.</p>
        </section>
        <OfferReviewSampleActions />
      </Container>
    </Section>
  );
}
