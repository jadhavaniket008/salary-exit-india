"use client";

import { useCallback, type ReactNode } from "react";
import { trackEvent } from "@/lib/analytics/events";
import { ShareResultPanel } from "@/components/sharing/ShareResultPanel";
import { BarList, Stat, StatGrid } from "@/components/tools/fields";
import { Button } from "@/components/ui";
import { formatPercent } from "@/lib/financial/money";
import type { PayChange, WrappedInput, WrappedResult, WrappedStep } from "@/lib/financial/wrapped/engine";
import { buildWrappedCards, formatMonths, formatSignedPercent } from "@/lib/financial/wrapped/share";
import { coverageNote, money, summaryRows } from "@/lib/financial/wrapped/summary";
import { MONTH_NAMES, type WrappedYear } from "@/lib/financial/wrapped/years";
import { formatInr } from "@/lib/format-inr";

type Props = {
  config: WrappedYear;
  input: WrappedInput;
  result: WrappedResult;
  steps: WrappedStep[];
  index: number;
  illustrative: boolean;
  onStep: (index: number) => void;
  onEdit: () => void;
};

function Big({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="break-words font-mono text-3xl font-semibold tabular-nums text-accent sm:text-4xl">{value}</p>
      <p className="mt-1 text-sm text-foreground-secondary">{label}</p>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="text-sm text-foreground-secondary">{children}</p>;
}

function changeText(change: PayChange): string {
  const what = change.field === "gross" ? "gross" : "take-home";
  const percent = change.percent === null ? "" : ` (${formatSignedPercent(change.percent)})`;
  return `${MONTH_NAMES[change.toMonth]}: regular ${what} went from ${formatInr(change.from)} in ${MONTH_NAMES[change.fromMonth]} to ${formatInr(change.to)}${percent}.`;
}

function StepBody({ config, input, result, illustrative, id }: Omit<Props, "steps" | "index" | "onStep" | "onEdit"> & { id: WrappedStep["id"] }) {
  const { year } = config;
  const { totals, savings } = result;

  switch (id) {
    case "intro": {
      const bars = input.months.flatMap((m, i) =>
        m.takeHome === null ? [] : [{ label: MONTH_NAMES[i] as string, value: m.takeHome + (m.bonusNet ?? 0) }],
      );
      return (
        <>
          <Big value={String(year)} label="January to December" />
          <Note>
            {result.mode === "annual"
              ? "Built from your annual totals."
              : `Gross pay entered for ${result.grossMonths} of 12 months, take-home for ${result.takeHomeMonths}.`}{" "}
            This is a calendar-year summary, not a tax return: January–March {year} belongs to {config.janToMarTaxPeriod}
            , April–December to {config.aprToDecTaxPeriod}.
          </Note>
          {result.mode === "monthly" && bars.length > 0 ? <BarList title="In the bank each month" bars={bars} /> : null}
        </>
      );
    }
    case "earnings":
      return (
        <>
          <Big value={money(result.totalEarnings)} label="Regular gross pay plus bonus before tax" />
          <StatGrid>
            <Stat label="Regular gross" value={money(totals.gross.value)} helper={coverageNote(totals.gross.months)} />
            <Stat label="Bonus before tax" value={money(totals.bonusGross.value)} />
          </StatGrid>
        </>
      );
    case "takeHome":
      return (
        <>
          <Big value={money(result.totalTakeHome)} label="Regular take-home plus bonus credited" />
          <StatGrid>
            <Stat label="Regular take-home" value={money(totals.takeHome.value)} helper={coverageNote(totals.takeHome.months)} />
            <Stat label="Bonus credited" value={money(totals.bonusNet.value)} />
            <Stat label="Average per month" value={money(result.averageMonthlyTakeHome)} />
            {result.highestMonth ? (
              <Stat label={`Highest month: ${MONTH_NAMES[result.highestMonth.month]}`} value={formatInr(result.highestMonth.amount)} />
            ) : null}
          </StatGrid>
        </>
      );
    case "deductions":
      return (
        <>
          <Big value={money(result.totalDeductions)} label="TDS, employee PF and professional tax you entered" />
          <StatGrid>
            <Stat label="Income tax deducted (TDS)" value={money(totals.tds.value)} helper={coverageNote(totals.tds.months)} />
            <Stat label="Employee PF" value={money(totals.employeePf.value)} helper={coverageNote(totals.employeePf.months)} />
            <Stat label="Professional tax" value={money(totals.professionalTax.value)} helper={coverageNote(totals.professionalTax.months)} />
            <Stat
              label="Employer PF"
              value={money(totals.employerPf.value)}
              helper="Not part of the total above. Some of it may go to pension (EPS)."
            />
          </StatGrid>
          <Note>
            {result.tdsShare.value === null
              ? `TDS as a share of earnings: not available. ${result.tdsShare.reason}`
              : `TDS was ${formatPercent(result.tdsShare.value, 1)} of total earnings.`}
          </Note>
          {result.tdsSplit ? (
            <StatGrid>
              <Stat label={`TDS Jan–Mar (${config.janToMarTaxPeriod})`} value={money(result.tdsSplit.janToMar)} />
              <Stat label={`TDS Apr–Dec (${config.aprToDecTaxPeriod})`} value={money(result.tdsSplit.aprToDec)} />
            </StatGrid>
          ) : (
            <Note>Annual totals cannot be split between {config.janToMarTaxPeriod} and {config.aprToDecTaxPeriod}.</Note>
          )}
          <Note>TDS is tax taken from pay, not your final tax. The final figure comes from the return for each tax year.</Note>
        </>
      );
    case "growth":
      return (
        <>
          <StatGrid>
            <Stat
              label={`Gross pay vs ${year - 1}`}
              value={result.grossGrowth.value === null ? "Not available" : formatSignedPercent(result.grossGrowth.value)}
              helper={result.grossGrowth.reason}
            />
            <Stat
              label={`Take-home vs ${year - 1}`}
              value={result.takeHomeGrowth.value === null ? "Not available" : formatSignedPercent(result.takeHomeGrowth.value)}
              helper={result.takeHomeGrowth.reason}
            />
          </StatGrid>
          {result.changes.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Changes during the year</h3>
              <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
                {result.changes.map((c) => (
                  <li key={c.toMonth}>{changeText(c)}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      );
    case "savings":
      return (
        <>
          <Big
            value={savings.value === null ? "Not available" : formatInr(savings.value)}
            label={savings.value === null ? (savings.reason ?? "") : "Saved during the year"}
          />
          {savings.ratePercent !== null ? (
            <Note>Savings rate: {formatPercent(savings.ratePercent, 1)} of take-home.</Note>
          ) : savings.value !== null ? (
            <Note>{savings.reason}</Note>
          ) : null}
          {savings.source === "derived" && input.monthlyExpenses !== null ? (
            <Note>
              Derived: take-home with bonus {money(result.totalTakeHome)} minus {formatInr(input.monthlyExpenses)} ×{" "}
              {savings.months} months of expenses. It assumes your average spending applied to each of those months.
            </Note>
          ) : null}
          {savings.source === "entered" ? <Note>This is the savings figure you entered.</Note> : null}
        </>
      );
    case "hourly":
      return (
        <>
          <Big
            value={result.hourly.value === null ? "Not available" : formatInr(result.hourly.value)}
            label={result.hourly.value === null ? (result.hourly.reason ?? "") : "Take-home per paid working hour"}
          />
          {result.hourly.value !== null && result.paidHours !== null ? (
            <Note>
              {money(result.totalTakeHome)} ÷ {result.paidHours.toLocaleString("en-IN")} paid hours. Commuting and unpaid
              overtime are not included unless you counted them in your hours.
            </Note>
          ) : null}
        </>
      );
    case "runway":
      return (
        <>
          <Big
            value={result.runwayMonths.value === null ? "Not available" : formatMonths(result.runwayMonths.value)}
            label={result.runwayMonths.value === null ? (result.runwayMonths.reason ?? "") : "Liquid savings would cover your expenses"}
          />
          {result.runwayMonths.value !== null ? (
            <Note>
              {money(input.liquidSavings)} ÷ {money(input.monthlyExpenses)} a month. It assumes no new income, no
              unusual costs and no change in prices.
            </Note>
          ) : null}
        </>
      );
    case "numbers":
      return (
        <dl className="divide-y divide-border">
          {summaryRows(year, input, result).map((row) => (
            <div key={row.label} className="flex flex-wrap justify-between gap-x-4 py-2 text-sm">
              <dt className="text-foreground-secondary">{row.label}</dt>
              <dd className="ml-auto text-right font-medium tabular-nums text-foreground">
                {row.value}
                {row.note ? <span className="block text-xs font-normal text-foreground-muted">{row.note}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      );
    case "share": {
      const cards = buildWrappedCards(year, result, illustrative);
      return (
        <>
          {cards ? (
            <ShareResultPanel tool="salary-wrapped" path={config.path} card={cards.card} cardWithAmounts={cards.cardWithAmounts} />
          ) : (
            <Note>
              A share card needs at least one of pay growth, savings rate or runway. Add previous-year pay, expenses or
              liquid savings to create one.
            </Note>
          )}
          <Note>Nothing is posted or published unless you choose to share it.</Note>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">Download annual summary</h3>
            <Note>The summary includes your rupee amounts. Keep the file private.</Note>
            <Button
              className="min-h-11"
              onClick={() => {
                trackEvent("report_downloaded", { tool: "salary-wrapped", format: "print" });
                window.print();
              }}
            >
              Print / save as PDF
            </Button>
          </div>
        </>
      );
    }
  }
}

export function Story(props: Props) {
  const { steps, index, result, illustrative, onStep, onEdit } = props;
  const step = steps[index];
  const last = index === steps.length - 1;
  // Stable ref: runs once for each new card, moving focus to its heading.
  const focusHeading = useCallback((node: HTMLHeadingElement | null) => {
    node?.focus();
  }, []);

  return (
    <div className="space-y-4">
      <p role="status" aria-live="polite" className="text-sm text-foreground-secondary">
        Step {index + 1} of {steps.length}
        {illustrative ? " · Illustrative example, not your data" : " · Estimate from your entries"}
      </p>
      <section
        key={step.id}
        aria-labelledby="wrapped-step-heading"
        className="animate-in space-y-4 rounded-xl border border-border bg-surface p-5 shadow-sm md:p-6"
      >
        <h2 id="wrapped-step-heading" ref={focusHeading} tabIndex={-1} className="text-xl font-semibold text-foreground">
          {step.title}
        </h2>
        <StepBody {...props} id={step.id} />
      </section>
      <div className="grid grid-cols-2 gap-2">
        <Button className="min-h-11" variant="secondary" disabled={index === 0} onClick={() => onStep(index - 1)}>
          Back
        </Button>
        <Button className="min-h-11" variant={last ? "secondary" : "primary"} disabled={last} onClick={() => onStep(index + 1)}>
          Next
        </Button>
      </div>
      {result.warnings.length > 0 ? (
        <ul className="list-inside list-disc space-y-1 rounded-lg bg-warning-bg p-3 text-xs text-warning">
          {result.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}
      <Button className="min-h-11" variant="ghost" onClick={onEdit}>
        Edit numbers and assumptions
      </Button>
    </div>
  );
}
