"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EstimateBadge } from "@/components/calculators/EstimateBadge";
import { MoneyField, SelectField, Stat, StatGrid } from "@/components/tools/fields";
import { Button, Card } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { formatPercent, formatSignedInr, parseAmount } from "@/lib/financial/money";
import { compareWithRange } from "@/lib/financial/benchmarking/range";
import { ROUTES } from "@/lib/routes";

const TOOL = { tool: "salaryBenchmark", mode: "range" };

type Measure = "fixed" | "ctc" | "cash";
const MEASURES: readonly { value: Measure; label: string }[] = [
  { value: "fixed", label: "Annual fixed pay" },
  { value: "ctc", label: "Annual total CTC" },
  { value: "cash", label: "Annual fixed pay plus target variable" },
];

const EMPTY = { offer: "", low: "", high: "" };
/** Illustrative figures, not market data. */
const EXAMPLE = { offer: "1400000", low: "1200000", high: "1800000" };

const LABELS = { offer: "Your offer (per year)", low: "Range bottom (per year)", high: "Range top (per year)" };

export function RangeComparisonCard() {
  const [form, setForm] = useState(EMPTY);
  const [measure, setMeasure] = useState<Measure>("fixed");

  const keys = ["offer", "low", "high"] as const;
  const parsed = Object.fromEntries(keys.map((k) => [k, parseAmount(form[k], { label: LABELS[k] })]));
  const errorFor = (k: (typeof keys)[number]) => {
    const p = parsed[k];
    return form[k].trim() !== "" && !p.ok ? p.error : undefined;
  };
  const complete = keys.every((k) => form[k].trim() !== "" && parsed[k].ok);
  const value = (k: (typeof keys)[number]) => {
    const p = parsed[k];
    return p.ok ? p.value : 0;
  };
  const result = complete ? compareWithRange({ offer: value("offer"), low: value("low"), high: value("high") }) : null;
  const comparison = result?.ok ? result.comparison : null;

  const hasResult = comparison !== null;
  useEffect(() => {
    if (hasResult) trackEvent("calculator_use", TOOL, { once: true });
  }, [hasResult]);

  const set = (key: (typeof keys)[number]) => (next: string) => {
    trackEvent("calculator_started", { tool: TOOL.tool }, { once: true });
    setForm((f) => ({ ...f, [key]: next }));
  };

  const where = comparison
    ? comparison.position === "below"
      ? "Below your range"
      : comparison.position === "above"
        ? "Above your range"
        : "Within your range"
    : "";

  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-lg font-semibold text-foreground">Compare with a range you supply</h2>
      <p className="text-sm text-foreground-secondary">
        Use a range from a job posting, a recruiter or HR for a similar role, city and experience level.
      </p>
      <SelectField<Measure>
        id="range-measure"
        label="What do all three figures measure?"
        value={measure}
        onChange={setMeasure}
        options={MEASURES}
        hint="Compare like with like: a CTC range and a fixed-pay offer are not comparable."
      />
      <MoneyField id="range-offer" label={LABELS.offer} value={form.offer} onChange={set("offer")} error={errorFor("offer")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <MoneyField id="range-low" label={LABELS.low} value={form.low} onChange={set("low")} error={errorFor("low")} />
        <MoneyField id="range-high" label={LABELS.high} value={form.high} onChange={set("high")} error={errorFor("high")} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className="min-h-11"
          onClick={() => {
            trackEvent("scenario_loaded", TOOL);
            setForm(EXAMPLE);
          }}
        >
          Load illustrative example
        </Button>
        <Button
          variant="ghost"
          className="min-h-11"
          onClick={() => {
            setForm(EMPTY);
            setMeasure("fixed");
          }}
        >
          Reset
        </Button>
      </div>
      {form === EXAMPLE ? (
        <p role="status" className="text-sm font-medium text-foreground-secondary">
          Illustrative example figures. Replace them with your own.
        </p>
      ) : null}

      <div aria-live="polite" className="space-y-3">
        {result && !result.ok ? (
          <p role="alert" className="text-sm text-negative">{result.error}</p>
        ) : null}
        {comparison ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-base font-semibold text-foreground">{where}</p>
              <EstimateBadge variant="formula" />
            </div>
            {comparison.positionPercent !== null ? (
              <>
                <p className="text-sm text-foreground-secondary">
                  {comparison.position === "within"
                    ? `${formatPercent(comparison.positionPercent, 0)} of the way from the bottom to the top of the range.`
                    : "Outside the two figures you entered."}
                </p>
                <div aria-hidden className="relative h-2 rounded-full bg-surface-subtle">
                  <div
                    className="absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded bg-accent-solid"
                    style={{ left: `${Math.min(100, Math.max(0, comparison.positionPercent))}%` }}
                  />
                </div>
              </>
            ) : null}
            <StatGrid>
              <Stat label="Offer minus range bottom" value={formatSignedInr(comparison.gapToLow)} helper="Per year" />
              <Stat label="Offer minus range midpoint" value={formatSignedInr(comparison.gapToMidpoint)} helper="Per year" />
              <Stat label="Offer minus range top" value={formatSignedInr(comparison.gapToHigh)} helper="Per year" />
            </StatGrid>
            <p className="text-xs text-foreground-muted">
              This is a position in your range, not a percentile. It says nothing about how many people earn more or
              less, and is only as good as the range.
            </p>
            <p className="text-sm text-foreground-secondary">
              Preparing to ask for more?{" "}
              <Link href={ROUTES.salaryNegotiation} className="underline underline-offset-2">
                Open the negotiation pack
              </Link>
              .
            </p>
          </>
        ) : result ? null : (
          <p className="text-sm text-foreground-muted">Enter your offer and both ends of the range.</p>
        )}
      </div>
    </Card>
  );
}
