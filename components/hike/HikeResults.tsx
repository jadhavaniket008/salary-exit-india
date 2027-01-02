"use client";

import { BarList, CompareTable, Stat, StatGrid } from "@/components/tools/fields";
import { ShareResultPanel } from "@/components/sharing/ShareResultPanel";
import { Button } from "@/components/ui";
import { formatInr } from "@/lib/format-inr";
import { formatPercent, formatSignedInr } from "@/lib/financial/money";
import type { HikeAnalysis, HikeAssumptions } from "@/lib/financial/hike/analysis";
import { trackEvent } from "@/lib/analytics/events";
import type { ShareCard } from "@/lib/sharing/card";
import { downloadBlob } from "@/lib/sharing/render";
import { ROUTES } from "@/lib/routes";

const tone = (n: number) => (n > 0 ? "positive" : n < 0 ? "negative" : "neutral") as "positive" | "negative" | "neutral";
const signedPct = (n: number | null) => (n === null ? "n/a" : `${n > 0 ? "+" : ""}${formatPercent(n)}`);

function breakEvenText(r: HikeAnalysis): string {
  if (r.breakEven.kind === "months") return `${r.breakEven.months} month(s)`;
  if (r.breakEven.kind === "never") return "Not recovered";
  return "No net one-time cost";
}

function cards(r: HikeAnalysis, a: HikeAssumptions, illustrative: boolean): { card: ShareCard; withAmounts: ShareCard } {
  const card: ShareCard = {
    kicker: "Real salary hike",
    headline: `${illustrative ? "A" : "My"} ${a.basis === "ctc" ? "CTC" : "gross"} hike is not ${illustrative ? "an" : "my"} in-hand hike`,
    primaryValue: signedPct(r.inHandHikePercent),
    primaryLabel: "estimated change in monthly take-home",
    supporting: [
      `${a.basis === "ctc" ? "CTC" : "Gross"} change: ${signedPct(r.ctcChangePercent)}`,
      `Real take-home after ${formatPercent(a.inflationPercent)} inflation: ${signedPct(r.realInHandGrowthPercent)}`,
      "Variable pay counted separately — it is not guaranteed",
    ],
    badge: illustrative ? "Illustrative" : "Estimate",
    cta: "Check your real hike",
  };
  return {
    card,
    withAmounts: {
      ...card,
      supporting: [
        `Monthly take-home: ${formatSignedInr(r.monthlyTakeHomeChange)}`,
        `After added expenses: ${formatSignedInr(r.monthlySurplusChange)} a month`,
        `${a.basis === "ctc" ? "CTC" : "Gross"} change: ${signedPct(r.ctcChangePercent)}`,
      ],
    },
  };
}

function toCsv(r: HikeAnalysis): string {
  const rows: (string | number)[][] = [
    ["Item", "Current", "Revised"],
    ["Monthly take-home", Math.round(r.current.monthlyTakeHome), Math.round(r.revised.monthlyTakeHome)],
    ["Monthly tax (fixed pay)", Math.round(r.current.monthlyTax), Math.round(r.revised.monthlyTax)],
    ["Monthly employee PF", Math.round(r.current.monthlyPf), Math.round(r.revised.monthlyPf)],
    ["Net variable pay (expected)", Math.round(r.current.variableNet), Math.round(r.revised.variableNet)],
    ["Annual cash (expected)", Math.round(r.current.annualCash), Math.round(r.revised.annualCash)],
    ["Annual income tax", Math.round(r.current.annualTax), Math.round(r.revised.annualTax)],
    [],
    ["First-year net benefit", Math.round(r.firstYearBenefit)],
    ["Recurring annual benefit", Math.round(r.recurringAnnualBenefit)],
    ["Estimate only - not tax or financial advice"],
  ];
  return rows.map((row) => row.join(",")).join("\r\n");
}

export function HikeResults({ result: r, assumptions: a, scenarioId, illustrative = false }: {
  result: HikeAnalysis;
  assumptions: HikeAssumptions;
  scenarioId?: string;
  /** True while the figures shown are an unedited fictional example. */
  illustrative?: boolean;
}) {
  const { card, withAmounts } = cards(r, a, illustrative);
  const label = a.basis === "ctc" ? "CTC" : "Gross";

  const download = () => {
    downloadBlob(new Blob([toCsv(r)], { type: "text/csv" }), "salaryexit-hike-estimate.csv");
    trackEvent("report_downloaded", { tool: "salary-hike", format: "csv" }, { once: true });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-surface p-5" role="status" aria-live="polite">
        <p className="text-sm text-foreground-secondary">Estimated monthly take-home change</p>
        <p className={`mt-1 font-mono text-3xl font-bold tabular-nums ${r.monthlyTakeHomeChange < 0 ? "text-negative" : "text-positive"}`}>
          {formatSignedInr(r.monthlyTakeHomeChange)}
        </p>
        <p className="mt-1 text-sm text-foreground">
          {formatInr(r.current.monthlyTakeHome)} → {formatInr(r.revised.monthlyTakeHome)} a month (fixed pay, {a.regime} regime)
        </p>
        <ul className="mt-3 space-y-1 text-sm text-foreground-secondary">
          {r.insights.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </div>

      <StatGrid>
        <Stat label={`${label} hike`} value={signedPct(r.ctcChangePercent)} helper={formatSignedInr(r.ctcChange)} />
        <Stat label="Fixed-pay hike" value={signedPct(r.fixedChangePercent)} helper={formatSignedInr(r.fixedChange)} />
        <Stat label="In-hand hike" value={signedPct(r.inHandHikePercent)} />
        <Stat label="Real in-hand growth" value={signedPct(r.realInHandGrowthPercent)} helper={`Inflation assumption ${formatPercent(a.inflationPercent)}; real ${label} growth ${signedPct(r.realCtcGrowthPercent)}`} />
        <Stat label="Annual cash change" value={formatSignedInr(r.annualTakeHomeChange)} tone={tone(r.annualTakeHomeChange)} helper="Fixed take-home plus net variable at expected payout" />
        <Stat label="Monthly surplus change" value={formatSignedInr(r.monthlySurplusChange)} tone={tone(r.monthlySurplusChange)} helper="After your expense differences" />
        <Stat label="First-year net benefit" value={formatSignedInr(r.firstYearBenefit)} tone={tone(r.firstYearBenefit)} helper="Includes one-time bonuses (after tax) and costs" />
        <Stat label="Recurring annual benefit" value={formatSignedInr(r.recurringAnnualBenefit)} tone={tone(r.recurringAnnualBenefit)} />
        <Stat label="Extra annual tax" value={formatSignedInr(r.incrementalAnnualTax)} />
        <Stat label="Extra annual employee PF" value={formatSignedInr(r.incrementalAnnualPf)} helper="Goes to your retirement savings, not spent" />
        <Stat label="One-time cost recovery" value={breakEvenText(r)} />
        <Stat
          label={`${label} needed to keep current surplus`}
          value={r.requiredCtcToBreakEven === null ? "n/a" : formatInr(r.requiredCtcToBreakEven)}
          helper="Keeps your variable share and added expenses"
        />
      </StatGrid>

      <BarList
        title="Where the revised monthly fixed gross goes"
        bars={[
          { label: "Take-home", value: r.revised.monthlyTakeHome },
          { label: "Income tax", value: r.revised.monthlyTax },
          { label: "Employee PF", value: r.revised.monthlyPf },
          { label: "Professional tax", value: r.revised.monthlyProfessionalTax },
        ]}
      />
      {r.revised.usedOverride ? (
        <p className="text-xs text-foreground-muted">
          Take-home uses the monthly figure you entered; tax and PF lines are still modelled and may not add up to it.
        </p>
      ) : null}

      <CompareTable
        caption="Variable pay scenarios"
        columns={r.scenarios.map((s) => `${s.payoutPercent}% payout`)}
        rows={[
          { label: "Net variable (revised)", values: r.scenarios.map((s) => formatInr(s.revised.variableNet)) },
          { label: "Annual cash change", values: r.scenarios.map((s) => formatSignedInr(s.annualCashChange)) },
          { label: "First-year benefit", values: r.scenarios.map((s) => formatSignedInr(s.firstYearBenefit)) },
        ]}
      />
      <p className="text-xs text-foreground-muted">Variable pay is never guaranteed; 0% shows the floor.</p>

      <ShareResultPanel tool="salary-hike" path={ROUTES.salaryHikeCalculator} scenarioId={scenarioId} card={card} cardWithAmounts={withAmounts} />

      <Button variant="secondary" className="min-h-11" onClick={download}>
        Download comparison (CSV)
      </Button>
    </div>
  );
}
