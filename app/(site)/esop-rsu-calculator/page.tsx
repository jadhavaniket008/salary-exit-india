import { EsopRsuClient } from "@/components/regulatory/EsopRsuClient";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { computeEquity, EQUITY_EXAMPLE } from "@/lib/financial/regulatory/equity";
import { SOURCES } from "@/lib/financial/regulatory/sources";
import { formatInr } from "@/lib/format-inr";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("esopRsu");

export default function EsopRsuPage() {
  const input = EQUITY_EXAMPLE;
  const result = computeEquity(input);
  const perquisite = result.ok && result.perquisite.status === "computed" ? result.perquisite : null;
  const sale = result.ok && result.sale?.status === "computed" ? result.sale : null;

  return (
    <ToolPageShell
      toolId="esopRsu"
      ruleLabel="Tax Year 2026–27 rates"
      content={
        <>
          {perquisite && sale ? (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground">Worked example (illustrative)</h2>
              <p className="text-sm leading-relaxed text-foreground-secondary">
                Salary {formatInr(input.salaryIncome)}, new regime. In July 2026 an employee exercises {input.shares} options
                of an Indian listed company at {formatInr(input.exercisePrice)} when the fair market value is{" "}
                {formatInr(input.fmv)}.
              </p>
              <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
                <li>Perquisite added to salary: {formatInr(perquisite.value)}.</li>
                <li>Extra tax: {formatInr(perquisite.tax)}. Cash needed including the exercise price: {formatInr(perquisite.cashNeeded)}.</li>
                <li>
                  Selling all shares at {formatInr(input.sale?.price ?? 0)} in August 2027 gives a long-term gain of{" "}
                  {formatInr(sale.gain)}; after the ₹1.25 lakh exemption, the extra tax is {formatInr(sale.tax)}, assuming
                  today’s rates still apply.
                </li>
              </ul>
            </section>
          ) : null}

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Two separate taxes</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>At exercise or vesting, fair market value minus what you pay is salary, taxed at your slab rate with surcharge and cess. Tax is due even if you do not sell.</li>
              <li>At sale, the change since then is a capital gain or loss.</li>
              <li>Indian listed shares: long term after 12 months, 12.5% above ₹1.25 lakh of such gains a year; short term 20%.</li>
              <li>Unlisted and foreign shares: long term after 24 months, 12.5% without the ₹1.25 lakh exemption; short term at slab rates.</li>
              <li>Surcharge on tax on these special-rate capital gains is capped at 15%.</li>
              <li>Fair market value: for Indian listed shares, the average of the opening and closing price on the exercise date; otherwise a merchant banker valuation. Applying the exercise rule to RSU vesting, and these rates to foreign shares, is our reading of the law.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Not calculated</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>Deferral of perquisite tax for eligible start-up employees.</li>
              <li>Foreign tax credit, currency conversion rules and foreign asset reporting.</li>
              <li>Perquisite tax for exercise or vesting outside Tax Year 2026–27.</li>
              <li>Marginal relief cases where capital gains sit just above ₹12 lakh or a surcharge threshold.</li>
              <li>Loss set-off, basic-exemption set-off against gains, and share-withholding arrangements.</li>
            </ul>
          </section>
        </>
      }
      faq={[
        {
          question: "Do I pay tax when options are granted or vest?",
          answer: "For options, tax arises at exercise. For RSUs, this tool treats vesting as the taxable event, which is our reading of how the same rule applies.",
        },
        {
          question: "What cost do you use when the shares are sold?",
          answer: "The fair market value taxed at exercise or vesting. This is an assumption: the cost-basis rules were not researched for this tool.",
        },
        {
          question: "Can I enter values in US dollars?",
          answer: "No. Enter rupee amounts. Conversion rules are not calculated here.",
        },
      ]}
      sources={[SOURCES.incomeTaxAct, SOURCES.incomeTaxRules, SOURCES.financeAct2026, SOURCES.taxRates]}
    >
      <EsopRsuClient />
    </ToolPageShell>
  );
}
