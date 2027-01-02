"use client";

import { useEffect, useState } from "react";
import { EstimateBadge } from "@/components/calculators/EstimateBadge";
import { ChoiceGroup, Disclosure, MoneyField, Stat, StatGrid } from "@/components/tools/fields";
import { Button, Card } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { formatInr } from "@/lib/format-inr";
import { formatPercent, formatSignedInr, parseAmount } from "@/lib/financial/money";
import { checkAffordability } from "@/lib/financial/benchmarking/affordability";
import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { affordabilityCards } from "@/lib/sharing/calculator-cards";
import { ROUTES } from "@/lib/routes";
import type { TaxRegime } from "@/types/salary";

const TOOL = { tool: "salaryBenchmark", mode: "affordability" };

const EMPTY = { ctc: "", expenses: "", variable: "", basic: "" };
/** Illustrative figures, not typical costs. */
const EXAMPLE = { ctc: "1400000", expenses: "65000", variable: "100000", basic: "" };

const LABELS = {
  ctc: "Offer CTC (per year)",
  expenses: "Your monthly expenses",
  variable: "Target variable pay inside CTC (per year, optional)",
  basic: "Basic pay (per year, optional)",
};

export function AffordabilityCard() {
  const [form, setForm] = useState(EMPTY);
  const [regime, setRegime] = useState<TaxRegime>("new");
  const [resetKey, setResetKey] = useState(0);

  const keys = ["ctc", "expenses", "variable", "basic"] as const;
  type Key = (typeof keys)[number];
  const parse = (k: Key) => parseAmount(form[k], { label: LABELS[k] });
  const errorFor = (k: Key) => {
    const p = parse(k);
    return form[k].trim() !== "" && !p.ok ? p.error : undefined;
  };
  const value = (k: Key): number | undefined => {
    const p = parse(k);
    return form[k].trim() !== "" && p.ok ? p.value : undefined;
  };
  const ctc = value("ctc");
  const expenses = value("expenses");
  const outcome =
    ctc !== undefined && expenses !== undefined && !keys.some(errorFor)
      ? checkAffordability({
          annualCtc: ctc,
          monthlyExpenses: expenses,
          variableTarget: value("variable"),
          basic: value("basic"),
          regime,
        })
      : null;
  const result = outcome?.ok ? outcome.result : null;

  const hasResult = result !== null;
  useEffect(() => {
    if (hasResult) trackEvent("calculator_use", TOOL, { once: true });
  }, [hasResult]);

  const field = (k: Key) => (
    <MoneyField
      id={`afford-${k}`}
      label={LABELS[k]}
      value={form[k]}
      error={errorFor(k)}
      onChange={(next) => {
        trackEvent("calculator_started", { tool: TOOL.tool }, { once: true });
        setForm((f) => ({ ...f, [k]: next }));
      }}
    />
  );

  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-lg font-semibold text-foreground">Does the offer cover your expenses?</h2>
      {field("ctc")}
      {field("expenses")}
      <Disclosure key={resetKey} title="Variable pay, Basic and tax regime" onOpen={() => trackEvent("advanced_mode_open", TOOL, { once: true })}>
        {field("variable")}
        {field("basic")}
        <ChoiceGroup<TaxRegime>
          name="afford-regime"
          legend="Tax regime"
          value={regime}
          onChange={setRegime}
          options={[
            { value: "new", label: "New regime" },
            { value: "old", label: "Old regime" },
          ]}
        />
      </Disclosure>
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
            setRegime("new");
            setResetKey((k) => k + 1);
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
        {outcome && !outcome.ok ? <p role="alert" className="text-sm text-negative">{outcome.error}</p> : null}
        {result ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-base font-semibold text-foreground">
                {result.status === "surplus"
                  ? "Covers your expenses"
                  : result.status === "shortfall"
                    ? "Does not cover your expenses"
                    : "Just breaks even"}
              </p>
              <EstimateBadge variant="model" />
            </div>
            <StatGrid>
              <Stat label="Estimated monthly take-home" value={formatInr(result.monthlyTakeHome)} helper={`Fixed pay only · ${regime === "new" ? "New" : "Old"} regime · Tax Year 2026–27`} />
              <Stat
                label="Left after expenses, per month"
                value={formatSignedInr(result.monthlySurplus)}
                tone={result.status === "shortfall" ? "negative" : "positive"}
                helper={result.expenseShare === null ? undefined : `Expenses use ${formatPercent(result.expenseShare, 0)} of take-home`}
              />
              {result.variableNetAtTarget > 0 ? (
                <Stat
                  label="Variable pay after tax, if paid in full"
                  value={formatInr(result.variableNetAtTarget)}
                  helper="Per year. Not guaranteed and not counted above."
                />
              ) : null}
            </StatGrid>
            <p className="text-xs text-foreground-muted">
              Assumes: fixed gross {formatInr(result.split.fixedGross)}, Basic {formatInr(result.split.basic)}, employer
              PF {formatInr(result.split.employerPf)} and gratuity {formatInr(result.split.gratuity)} inside CTC, employee
              PF {formatInr(result.monthlyPf)} a month on the capped wage, professional tax{" "}
              {formatInr(result.monthlyProfessionalTax * 12)} a year, income tax {formatInr(result.monthlyTax)} a month.
              No HRA exemption or other deductions are applied, and insurance costs inside CTC are ignored.
            </p>
            <CalculatorShare
              tool="salary-benchmark"
              path={ROUTES.salaryBenchmark}
              cards={affordabilityCards({ expenseShare: result.expenseShare, illustrative: form === EXAMPLE })}
            />
          </>
        ) : outcome ? null : (
          <p className="text-sm text-foreground-muted">Enter the offer CTC and your monthly expenses.</p>
        )}
      </div>
    </Card>
  );
}
