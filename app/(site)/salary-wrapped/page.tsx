import Link from "next/link";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { computeWrapped } from "@/lib/financial/wrapped/engine";
import { exampleForm, parseWrappedForm } from "@/lib/financial/wrapped/form";
import { buildWrappedCards } from "@/lib/financial/wrapped/share";
import { CURRENT_WRAPPED_YEAR } from "@/lib/financial/wrapped/years";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("salaryWrapped");

export default function SalaryWrappedPage() {
  const { year, path, janToMarTaxPeriod, aprToDecTaxPeriod } = CURRENT_WRAPPED_YEAR;
  const { input } = parseWrappedForm(exampleForm());
  const card = buildWrappedCards(year, computeWrapped(input), true)?.card;

  return (
    <ToolPageShell
      toolId="salaryWrapped"
      ruleLabel={`Current edition: calendar year ${year}`}
      content={
        <div className="space-y-8 text-sm leading-relaxed text-foreground-secondary">
          <section aria-labelledby="wrapped-computes" className="space-y-2">
            <h2 id="wrapped-computes" className="text-lg font-semibold text-foreground">
              What it computes
            </h2>
            <ul className="list-inside list-disc space-y-1">
              <li>Total earnings and total take-home, including bonus.</li>
              <li>TDS, employee PF, employer PF and professional tax you entered.</li>
              <li>Pay changes during the year, and growth against the previous year if you give it.</li>
              <li>Savings and savings rate, take-home per paid hour, and months of financial runway.</li>
              <li>A share card without rupee amounts, and a printable annual summary.</li>
            </ul>
            <p>It only adds up and divides your own figures. Anything you leave blank is shown as not entered.</p>
          </section>

          <section aria-labelledby="wrapped-privacy" className="space-y-2">
            <h2 id="wrapped-privacy" className="text-lg font-semibold text-foreground">
              Privacy
            </h2>
            <p>
              Figures are processed in your browser and are not uploaded or published. They are kept in memory only,
              unless you tick “Remember on this device”, which stores them in this browser until you delete them. The
              share image is created on your device and is shared only when you choose to.
            </p>
          </section>

          <section aria-labelledby="wrapped-calendar" className="space-y-2">
            <h2 id="wrapped-calendar" className="text-lg font-semibold text-foreground">
              Calendar year, not tax year
            </h2>
            <p>
              The {year} edition covers January–December {year}. January–March falls in {janToMarTaxPeriod};
              April–December falls in {aprToDecTaxPeriod}.
            </p>
          </section>

          {card ? (
            <section aria-labelledby="wrapped-sample" className="space-y-2">
              <h2 id="wrapped-sample" className="text-lg font-semibold text-foreground">
                Sample share card (illustrative)
              </h2>
              <div className="rounded-xl border border-border bg-surface p-4">
                <p className="font-semibold text-foreground">{card.headline}</p>
                <p className="mt-2 font-mono text-3xl font-semibold text-accent">{card.primaryValue}</p>
                <p>{card.primaryLabel}</p>
                <ul className="mt-2 list-inside list-disc">
                  {card.supporting.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <p>Fictional figures. No rupee amounts appear on the default card.</p>
            </section>
          ) : null}
        </div>
      }
    >
      <div className="rounded-xl border border-border bg-surface p-5">
        <h2 className="text-lg font-semibold text-foreground">Salary Wrapped {year}</h2>
        <p className="mt-1 text-sm text-foreground-secondary">
          Enter your year month by month or as annual totals. It works with whatever you have.
        </p>
        <Link
          href={path}
          className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-accent-solid px-4 text-sm font-medium text-white hover:bg-accent-solid-hover"
        >
          Start my {year} summary
        </Link>
      </div>
    </ToolPageShell>
  );
}
