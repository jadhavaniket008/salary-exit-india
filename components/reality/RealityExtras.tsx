"use client";

import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { formatInr } from "@/lib/format-inr";
import { compareWithPublishedMean } from "@/lib/financial/benchmarking/compare";
import { findPlfsReference } from "@/lib/financial/benchmarking/published";
import { formatPercent } from "@/lib/financial/money";
import {
  expenseAdjustedScenario,
  realityMetrics,
  salaryGrowthScenario,
} from "@/lib/financial/reality/metrics";
import { hikeDisposableCards, runwayCards } from "@/lib/sharing/calculator-cards";
import { ROUTES } from "@/lib/routes";

export function RealityExtras({
  inHandMonthly,
  monthlyExpenses,
  annualGrossSalary,
  liquidSavings,
  monthlyCommitments,
  showGovernmentComparison,
}: {
  inHandMonthly: number;
  monthlyExpenses: number;
  annualGrossSalary: number;
  liquidSavings: number | null;
  monthlyCommitments: number | null;
  showGovernmentComparison: boolean;
}) {
  const metrics = realityMetrics({
    monthlyTakeHome: inHandMonthly,
    monthlyExpenses,
    monthlyFixedCommitments: monthlyCommitments ?? 0,
    liquidSavings: liquidSavings ?? undefined,
  });
  if ("error" in metrics) return null;

  const dearer = expenseAdjustedScenario(inHandMonthly, monthlyExpenses, 10);
  const raise = salaryGrowthScenario(inHandMonthly, monthlyExpenses, 10);
  const government = showGovernmentComparison
    ? compareWithPublishedMean({
        userValue: annualGrossSalary / 12,
        userMeasure: "monthly-reported-earnings",
        reference: findPlfsReference({ geography: "all-india", sector: "rural-urban" }),
      })
    : null;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Metric label="Monthly surplus" value={formatInr(metrics.monthlySurplus)} helper="Estimated in-hand minus modeled monthly spend." />
        <Metric
          label="Savings rate"
          value={metrics.savingsRate === null ? "—" : formatPercent(metrics.savingsRate * 100, 1)}
          helper="Share of estimated in-hand left after modeled spend."
        />
        <Metric label="Annual surplus" value={formatInr(metrics.annualSurplus)} helper="Monthly surplus multiplied by 12. Not a forecast." />
        <Metric
          label="Liquid savings runway"
          value={metrics.liquidSavingsRunwayMonths === null ? "Enter liquid savings" : `${metrics.liquidSavingsRunwayMonths.toFixed(1)} months`}
          helper="Liquid savings divided by modeled monthly expenses."
        />
        <Metric
          label="Fixed commitment ratio"
          value={metrics.fixedCommitmentRatio === null ? "—" : formatPercent(metrics.fixedCommitmentRatio * 100, 1)}
          helper="Optional EMIs and other fixed commitments divided by estimated in-hand."
        />
      </div>
      <p className="text-sm text-foreground-secondary">
        These are separate metrics, not a credit score, financial-health certificate or investment recommendation.
      </p>
      {"error" in dearer || "error" in raise ? null : (
        <div className="space-y-2 text-sm text-foreground-secondary">
          <p>
            If modeled expenses were 10% higher, monthly surplus would be {formatInr(dearer.monthlySurplus)}.
          </p>
          <p>
            If estimated take-home were 10% higher and expenses stayed the same, monthly surplus would be{" "}
            {formatInr(raise.monthlySurplus)}. A 10% salary rise is not the same as a 10% rise in disposable income.
          </p>
        </div>
      )}
      {government ? (
        government.status === "ok" ? (
          <p className="text-sm text-foreground-secondary">
            Optional official comparison: estimated monthly gross {formatInr(annualGrossSalary / 12)} is{" "}
            {government.earningsMultiple.toFixed(2)}× the PLFS 2025 all-India regular salaried average of{" "}
            {formatInr(government.referenceValue, { decimals: true })}. Gross is not take-home, and this is not a
            percentile. Source: {government.reference.source}.
          </p>
        ) : (
          <p className="text-sm text-foreground-secondary">The official earnings comparison is unavailable for this result.</p>
        )
      ) : null}
      {metrics.liquidSavingsRunwayMonths !== null ? (
        <CalculatorShare tool="salary-reality-check" path={ROUTES.salaryRealityCheck} cards={runwayCards({ months: metrics.liquidSavingsRunwayMonths })} />
      ) : null}
      {"error" in raise ? null : (
        <CalculatorShare
          tool="salary-reality-check"
          path={ROUTES.salaryRealityCheck}
          cards={hikeDisposableCards({
            salaryChangePercent: 10,
            disposableChangePercent:
              metrics.monthlySurplus === 0 ? 0 : ((raise.monthlySurplus - metrics.monthlySurplus) / Math.abs(metrics.monthlySurplus)) * 100,
          })}
        />
      )}
    </div>
  );
}

function Metric({ label, value, helper }: { label: string; value: string; helper: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <p className="text-xs font-semibold uppercase text-foreground-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      <p className="mt-1 text-xs text-foreground-muted">{helper}</p>
    </div>
  );
}
