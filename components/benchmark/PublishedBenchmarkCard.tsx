"use client";

import { useMemo, useState } from "react";
import { EstimateBadge } from "@/components/calculators/EstimateBadge";
import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { CheckboxField, ChoiceGroup, MoneyField, SelectField, Stat, StatGrid } from "@/components/tools/fields";
import { Button, Card } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { formatInr } from "@/lib/format-inr";
import { compareWithPublishedMean, historicalChange, refusePercentileFromAverage, taxBandPlacement } from "@/lib/financial/benchmarking/compare";
import { MEASURE_LABELS, type EarningsMeasure } from "@/lib/financial/benchmarking/measures";
import {
  ageCohortStatus,
  findPlfsReference,
  historicalPersonSeries,
  occupationOptions,
  plfsGeographyOptions,
  taxSalaryBands,
} from "@/lib/financial/benchmarking/published";
import { formatPercent, formatSignedInr, parseAmount } from "@/lib/financial/money";
import { publishedBenchmarkCards } from "@/lib/sharing/calculator-cards";
import { ROUTES } from "@/lib/routes";

const TOOL = { tool: "salaryBenchmark", mode: "published" };

type AmountMode = "monthly" | "annual";
type Definition = Extract<
  EarningsMeasure,
  "monthly-reported-earnings" | "annual-gross-salary" | "fixed-salary" | "annual-total-compensation" | "monthly-take-home"
>;

const DEFINITIONS: Record<AmountMode, readonly { value: Definition; label: string }[]> = {
  monthly: [
    { value: "monthly-reported-earnings", label: "Monthly reported earnings" },
    { value: "monthly-take-home", label: "Monthly take-home" },
  ],
  annual: [
    { value: "annual-gross-salary", label: "Annual gross salary" },
    { value: "fixed-salary", label: "Annual fixed salary" },
    { value: "annual-total-compensation", label: "Annual total compensation" },
  ],
};

export function PublishedBenchmarkCard() {
  const [amountMode, setAmountMode] = useState<AmountMode>("monthly");
  const [amount, setAmount] = useState("");
  const [definition, setDefinition] = useState<Definition>("monthly-reported-earnings");
  const [geography, setGeography] = useState("all-india");
  const [sector, setSector] = useState<"rural-urban" | "rural" | "urban">("rural-urban");
  const [occupation, setOccupation] = useState("");
  const [convertAnnual, setConvertAnnual] = useState(false);

  const parsed = parseAmount(amount, { label: amountMode === "monthly" ? "Monthly earnings" : "Annual salary", min: 0 });
  const geographies = plfsGeographyOptions();
  const occupations = occupationOptions();
  const age = ageCohortStatus();

  const outcome = useMemo(() => {
    if (amount.trim() === "" || !parsed.ok) return null;
    const userMeasure: EarningsMeasure = definition;
    const canUsePlfs =
      definition === "monthly-reported-earnings" || (amountMode === "annual" && convertAnnual && definition === "annual-gross-salary");
    const userValue =
      definition === "monthly-reported-earnings" ? parsed.value : convertAnnual ? parsed.value / 12 : parsed.value;
    const reference = findPlfsReference({
      geography: occupation ? "all-india" : geography,
      sector,
      occupation: occupation || undefined,
    });
    const comparison = canUsePlfs
      ? compareWithPublishedMean({
          userValue,
          userMeasure: "monthly-reported-earnings",
          reference,
        })
      : compareWithPublishedMean({ userValue: parsed.value, userMeasure, reference });
    const history = historicalPersonSeries();
    const change = historicalChange(history.find((row) => row.referenceYear === 2024), history.find((row) => row.referenceYear === 2025));
    const tax =
      definition === "annual-gross-salary" || definition === "fixed-salary"
        ? taxBandPlacement(parsed.value, taxSalaryBands())
        : null;
    return { comparison, change, tax, reference, userValue, canUsePlfs };
  }, [amount, amountMode, convertAnnual, definition, geography, occupation, parsed, sector]);

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-foreground">Compare with published earnings</h2>
        <EstimateBadge />
      </div>
      <p className="text-sm leading-relaxed text-foreground-secondary">
        Official MoSPI PLFS figures are averages of monthly reported earnings for regular wage or salaried employees.
        They are not take-home pay, not CTC, and not a percentile. Gender is not required.
      </p>
      <ChoiceGroup
        name="bench-amount-mode"
        legend="What are you entering?"
        value={amountMode}
        onChange={(value) => {
          setAmountMode(value);
          setDefinition(value === "monthly" ? "monthly-reported-earnings" : "annual-gross-salary");
          setConvertAnnual(false);
        }}
        options={[
          { value: "monthly", label: "Monthly earnings" },
          { value: "annual", label: "Annual salary" },
        ]}
      />
      <MoneyField
        id="bench-amount"
        label={amountMode === "monthly" ? "Your monthly earnings" : "Your annual salary"}
        value={amount}
        onChange={(value) => {
          setAmount(value);
          if (value.trim()) trackEvent("calculator_started", { tool: TOOL.tool }, { once: true });
        }}
        error={amount.trim() !== "" && !parsed.ok ? parsed.error : undefined}
      />
      <SelectField
        id="bench-definition"
        label="Salary definition"
        value={definition}
        onChange={setDefinition}
        options={DEFINITIONS[amountMode]}
      />
      <SelectField
        id="bench-geography"
        label="Broad location"
        value={geography}
        onChange={setGeography}
        options={geographies}
        hint="State or all-India. City-level PLFS earnings are not published in the tables used here."
      />
      <SelectField
        id="bench-sector"
        label="Rural, urban or both"
        value={sector}
        onChange={setSector}
        options={[
          { value: "rural-urban", label: "Rural and urban combined" },
          { value: "urban", label: "Urban" },
          { value: "rural", label: "Rural" },
        ]}
      />
      <SelectField
        id="bench-occupation"
        label="Occupation group, optional and all-India only"
        value={occupation}
        onChange={setOccupation}
        options={[{ value: "", label: "All regular salaried employees" }, ...occupations]}
      />
      {amountMode === "annual" ? (
        <CheckboxField
          id="bench-convert"
          checked={convertAnnual}
          onChange={setConvertAnnual}
          label="Treat this annual gross as 12 equal monthly payments so it can be set beside the published monthly average. This conversion is labelled and is not an official PLFS figure."
        />
      ) : null}

      {outcome ? (
        <div className="space-y-3" role="status">
          {outcome.comparison.status === "ok" ? (
            <>
              <StatGrid>
                <Stat label="Your entered figure" value={formatInr(outcome.canUsePlfs ? outcome.userValue : parsed.ok ? parsed.value : 0)} helper={MEASURE_LABELS[definition]} />
                <Stat
                  label="Published reference average"
                  value={formatInr(outcome.comparison.referenceValue, { decimals: true })}
                  helper={`${outcome.comparison.reference.sourceTable} · ${outcome.comparison.reference.referenceYear}`}
                />
                <Stat label="Absolute difference" value={formatSignedInr(outcome.comparison.absoluteDifference)} />
                <Stat label="Earnings multiple" value={`${outcome.comparison.earningsMultiple.toFixed(2)}×`} />
                <Stat label="Percentage difference" value={formatPercent(outcome.comparison.percentageDifference, 1)} />
              </StatGrid>
              <p className="text-sm leading-relaxed text-foreground-secondary">{outcome.comparison.interpretation}</p>
              <p className="text-sm text-foreground-secondary">
                Source:{" "}
                <a className="underline" href={outcome.comparison.reference.sourceUrl}>
                  {outcome.comparison.reference.source}
                </a>
                . Reference year {String(outcome.comparison.reference.referenceYear)}.
              </p>
              <ul className="list-inside list-disc text-sm text-foreground-secondary">
                {outcome.comparison.limitations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <CalculatorShare
                tool="salary-benchmark"
                path={ROUTES.salaryBenchmark}
                cards={publishedBenchmarkCards({
                  multiple: outcome.comparison.earningsMultiple,
                  referenceYear: String(outcome.comparison.reference.referenceYear),
                  sourceLabel: "MoSPI PLFS published average",
                })}
              />
            </>
          ) : (
            <div className="space-y-2 rounded-xl border border-border bg-surface-subtle p-4 text-sm text-foreground-secondary">
              <p>
                {outcome.comparison.status === "incompatible-measure"
                  ? outcome.comparison.message
                  : outcome.comparison.status === "missing-dataset"
                    ? "That published comparison is unavailable for the selected location or occupation."
                    : outcome.comparison.status === "zero-reference"
                      ? "The published reference is zero, so a multiple cannot be shown."
                      : "This comparison cannot be shown."}
              </p>
              <p>
                Alternatives: enter monthly reported earnings to compare with PLFS; use the range tool below; or open the
                Salary Reality Check for take-home and expenses. Occupation comparisons are all-India only. Age-cohort
                earnings are unavailable: {age.reason}
              </p>
            </div>
          )}
          {outcome.change.status === "ok" ? (
            <p className="text-sm text-foreground-secondary">
              Published all-India person average moved from {formatInr(outcome.change.earlier.value)} in 2024 to{" "}
              {formatInr(outcome.change.later.value)} in 2025 ({formatPercent(outcome.change.percentageDifference, 1)}).{" "}
              {outcome.change.caveat}
            </p>
          ) : null}
          {outcome.tax?.status === "ok" ? (
            <p className="text-sm text-foreground-secondary">
              Tax-return context only: the annual figure falls in the published individual-filer band{" "}
              {outcome.tax.band.bandLabel} for AY 2023-24 ({outcome.tax.band.sampleSize?.toLocaleString("en-IN")} returns).{" "}
              {outcome.tax.note}
            </p>
          ) : null}
          <p className="text-xs text-foreground-muted">{refusePercentileFromAverage().message}</p>
        </div>
      ) : (
        <p className="text-sm text-foreground-muted">Enter monthly earnings or an annual salary to see a published comparison.</p>
      )}
      <Button type="button" variant="secondary" className="min-h-11" onClick={() => setAmount("")}>
        Clear comparison
      </Button>
    </Card>
  );
}
