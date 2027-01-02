import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { computeWrapped } from "@/lib/financial/wrapped/engine";
import { exampleForm, parseWrappedForm } from "@/lib/financial/wrapped/form";
import { summaryRows } from "@/lib/financial/wrapped/summary";
import { getWrappedYear } from "@/lib/financial/wrapped/years";
import { SalaryWrappedClient } from "./SalaryWrappedClient";

/** Server-rendered shell for one wrapped year; each year's page.tsx only passes the year. */
export function WrappedYearPage({ year }: { year: number }) {
  const config = getWrappedYear(year);
  const { input } = parseWrappedForm(exampleForm());
  const rows = summaryRows(year, input, computeWrapped(input));

  return (
    <ToolPageShell
      toolId={config.toolId}
      ruleLabel={`Calendar year ${year} (January–December)`}
      content={
        <div className="space-y-8 text-sm leading-relaxed text-foreground-secondary">
          <section aria-labelledby="wrapped-calendar" className="space-y-2">
            <h2 id="wrapped-calendar" className="text-lg font-semibold text-foreground">
              Calendar year {year} is not one tax year
            </h2>
            <p>
              Salary Wrapped covers January–December {year}. Tax years run April to March, so January–March {year} falls
              in {config.janToMarTaxPeriod} and April–December {year} falls in {config.aprToDecTaxPeriod}. Do not compare
              the TDS total here with a single year’s tax liability, Form 16 or return.
            </p>
          </section>

          <section aria-labelledby="wrapped-example" className="space-y-2">
            <h2 id="wrapped-example" className="text-lg font-semibold text-foreground">
              Worked example (illustrative)
            </h2>
            <p>
              Regular gross pay of ₹1,00,000 a month from January to March and ₹1,10,000 from April, a March bonus of
              ₹50,000 (₹40,000 after tax), average expenses of ₹55,000, liquid savings of ₹3,30,000, 45 paid hours a
              week for 48 weeks. Previous year: gross ₹12,00,000, take-home ₹10,72,000.
            </p>
            <dl className="divide-y divide-border rounded-xl border border-border bg-surface px-4">
              {rows.map((row) => (
                <div key={row.label} className="flex flex-wrap justify-between gap-x-4 py-2">
                  <dt>{row.label}</dt>
                  <dd className="ml-auto text-right font-medium tabular-nums text-foreground">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="wrapped-assumptions" className="space-y-2">
            <h2 id="wrapped-assumptions" className="text-lg font-semibold text-foreground">
              Assumptions and limits
            </h2>
            <ul className="list-inside list-disc space-y-1">
              <li>Total earnings = regular gross + bonus before tax. Total take-home = regular take-home + bonus credited.</li>
              <li>Blank means not entered. Missing months are never estimated or scaled up to a full year.</li>
              <li>Comparison with the previous year and hourly earnings need all 12 months, or annual totals.</li>
              <li>Derived savings = total take-home − average monthly expenses × months with take-home entered.</li>
              <li>Savings rate = savings ÷ total take-home. Runway = liquid savings ÷ monthly expenses.</li>
              <li>Tax is not recalculated: TDS is only what you enter.</li>
              <li>There are no national rankings or comparisons with other people.</li>
            </ul>
          </section>
        </div>
      }
      faq={[
        {
          question: "Is my salary data uploaded or saved?",
          answer:
            "No. Entries stay in your browser’s memory and disappear when you close or reload the page. They are stored on your device only if you tick “Remember on this device”, and you can delete that copy.",
        },
        {
          question: "What if I changed jobs or had months without pay?",
          answer:
            "Add up what every employer paid in each month. Enter 0 for a month without pay. Leave a month blank only if you do not know the figure.",
        },
        {
          question: "Does the share card show my salary?",
          answer:
            "The default card shows only percentages and months of runway. Rupee amounts appear only if you tick the box to include them.",
        },
      ]}
    >
      <SalaryWrappedClient year={year} />
    </ToolPageShell>
  );
}
