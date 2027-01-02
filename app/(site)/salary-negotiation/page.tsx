import { NegotiationClient } from "@/components/negotiation/NegotiationClient";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { PF_OFFICIAL_SOURCE } from "@/lib/config/pf";
import { analyseNegotiation, NEGOTIATION_EXAMPLE_INPUT } from "@/lib/financial/negotiation/analysis";
import { formatSignedInr } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("salaryNegotiation");

export default function SalaryNegotiationPage() {
  const outcome = analyseNegotiation(NEGOTIATION_EXAMPLE_INPUT);
  const example = outcome.ok ? outcome.result : null;
  const input = NEGOTIATION_EXAMPLE_INPUT;

  return (
    <ToolPageShell
      toolId="salaryNegotiation"
      ruleLabel="Tax Year 2026–27 rules"
      content={
        <>
          {example ? (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground">Worked example (illustrative)</h2>
              <p className="text-sm leading-relaxed text-foreground-secondary">
                Current CTC {formatInr(input.currentCtc)} with {input.currentVariablePercent}% variable, an offer of{" "}
                {formatInr(input.proposedCtc)} with {input.proposedVariablePercent}% variable, and a desired CTC of{" "}
                {formatInr(example.ask.ctc)}. Under the new regime, with Basic at {input.basicSharePercent}% of CTC and
                PF on the statutory ceiling:
              </p>
              <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
                <li>Estimated monthly take-home today: {formatInr(example.current.monthlyTakeHome)}.</li>
                <li>
                  At the offer: {formatInr(example.proposed.monthlyTakeHome)} (
                  {formatSignedInr(example.monthly.proposedVsCurrent)} a month).
                </li>
                <li>
                  At the desired CTC: {formatInr(example.ask.monthlyTakeHome)} (
                  {formatSignedInr(example.monthly.askVsProposed)} a month more than the offer).
                </li>
                {example.breakEvenCtc !== null ? (
                  <li>CTC that would only match today’s take-home: {formatInr(example.breakEvenCtc)}.</li>
                ) : null}
              </ul>
            </section>
          ) : null}

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">How the figures are worked out</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>CTC less variable pay, employer PF and gratuity accrual gives the fixed cash salary.</li>
              <li>Monthly take-home is fixed salary less employee PF, professional tax and estimated income tax.</li>
              <li>The CTC for a take-home target is the smallest CTC whose modelled take-home reaches it. When you give no desired CTC, the ask is that figure rounded up to the next ₹10,000.</li>
              <li>A suggested joining bonus covers one year of the gap to your ask, plus relocation, after the extra tax on the bonus. It does not repeat.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Negotiating honestly</h2>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              The drafts mention another offer only if you enter one and choose to include it, and they make no claims
              about market pay. Employers may ask for proof of an offer or current salary, so state only what you can
              support. Get the final figures in writing before you resign.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Limits</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>Estimates only; employer payroll and policy decide actual pay.</li>
              <li>Old-regime results include only the standard deduction, employee PF and professional tax, not HRA or other claims.</li>
              <li>A competing offer is modelled with the same fixed/variable split as the main offer.</li>
              <li>ESOPs, insurance value, retention bonuses and perquisites are not modelled.</li>
            </ul>
          </section>
        </>
      }
      faq={[
        {
          question: "How much should I ask for?",
          answer: "Start from the monthly take-home you need, then check the CTC that produces it under your salary structure. This tool does not know what the market pays for your role.",
        },
        {
          question: "Should I mention another offer?",
          answer: "Only if it is real and you are comfortable being asked about it. The email includes it only when you tick the box.",
        },
        {
          question: "Is what I type stored or sent anywhere?",
          answer: "The calculation and drafts run in your browser. The figures you type are not saved by this tool or added to the page address.",
        },
      ]}
      sources={[
        { label: "Income Tax Department — income from salary", url: "https://www.incometaxindia.gov.in/income-from-salary", note: "Official" },
        { label: "PIB — EPF wage ceiling", url: PF_OFFICIAL_SOURCE, note: "Official" },
      ]}
    >
      <NegotiationClient />
    </ToolPageShell>
  );
}
