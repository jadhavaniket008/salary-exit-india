"use client";

import { useEffect } from "react";
import { ValidationSummary } from "@/components/calculators";
import { CompareTable, NumberField } from "@/components/tools/fields";
import { formatInr } from "@/lib/format-inr";
import { formatPercent, formatSignedInr, percentChange } from "@/lib/financial/money";
import { parseScenarioForm, type ScenarioFormValues } from "@/lib/financial/government/form";
import { computeHypotheticalScenario, type GovSalaryInput, type GovSalaryResult } from "@/lib/financial/government/salary";
import { StatusTag } from "./StatusTag";

const ROWS: [string, (r: GovSalaryResult) => number][] = [
  ["Basic pay", (r) => r.basicPay],
  ["DA", (r) => r.da],
  ["HRA", (r) => r.hra],
  ["Transport + DA", (r) => r.transportBase + r.transportDa],
  ["Gross pay", (r) => r.gross],
  ["NPS/UPS share", (r) => r.employeePension],
  ["Income tax", (r) => r.monthlyTax],
  ["Take-home", (r) => r.takeHome],
];

export function ScenarioPanel({ input, values, onChange, onCompared }: {
  input: GovSalaryInput | null;
  values: ScenarioFormValues;
  onChange: (values: ScenarioFormValues) => void;
  onCompared: () => void;
}) {
  const update = (patch: Partial<ScenarioFormValues>) => onChange({ ...values, ...patch });
  const parsed = parseScenarioForm(values);
  const result = input && parsed.value ? computeHypotheticalScenario(input, parsed.value) : null;
  const compared = result !== null;

  useEffect(() => {
    if (compared) onCompared();
  }, [compared, onCompared]);

  return (
    <section aria-labelledby="gov-scenario-heading" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="gov-scenario-heading" className="text-lg font-semibold text-foreground">8th CPC “what if”</h2>
        <StatusTag status="hypothetical" />
      </div>
      <p className="rounded-xl border border-border-strong bg-surface-subtle p-4 text-sm text-foreground">
        <strong>Nothing here is approved.</strong> The 8th Pay Commission has been constituted, but no fitment factor,
        effective date, pay matrix or arrears have been announced. You choose the number; this only does the arithmetic.
      </p>
      <ValidationSummary messages={Object.values(parsed.errors).filter((m): m is string => Boolean(m))} />
      <div className="grid gap-4 sm:grid-cols-3">
        <NumberField
          id="gov-fitment"
          label="Your hypothetical fitment factor"
          value={values.fitmentFactor}
          onChange={(fitmentFactor) => update({ fitmentFactor })}
          error={parsed.errors.fitmentFactor}
          hint="Multiplies current basic pay. From 1 to 10."
        />
        <NumberField
          id="gov-scenario-da"
          label="Assumed DA on new basic (%)"
          value={values.daPercent}
          onChange={(daPercent) => update({ daPercent })}
          error={parsed.errors.scenarioDa}
          hint="Your assumption; 0 is only a starting point."
        />
        <NumberField
          id="gov-scenario-hra"
          label="Assumed HRA rate (%, optional)"
          value={values.hraPercent}
          onChange={(hraPercent) => update({ hraPercent })}
          error={parsed.errors.scenarioHra}
          hint="Blank applies the 7th CPC rate table at your assumed DA, without minimums."
        />
      </div>

      <div aria-live="polite" className="space-y-3">
        {result ? (
          <>
            <CompareTable
              caption="Today’s pay compared with your hypothetical scenario, per month"
              columns={["Today (7th CPC)", "Your hypothetical", "Change"]}
              rows={ROWS.map(([label, pick]) => ({
                label,
                values: [
                  formatInr(pick(result.current)),
                  formatInr(pick(result.hypothetical)),
                  formatSignedInr(pick(result.hypothetical) - pick(result.current)),
                ],
              }))}
            />
            <p className="text-sm font-medium text-foreground">
              In your hypothetical, gross pay changes by {formatPercent(percentChange(result.current.gross, result.hypothetical.gross), 1)}.
              A fitment factor is not the same as a pay rise, because DA and HRA are also reset by your assumptions.
            </p>
          </>
        ) : (
          <p className="rounded-xl border border-border bg-surface p-4 text-sm text-foreground-secondary">
            {input ? "Type a fitment factor to see your scenario." : "Choose your pay in the Salary view first, then type a fitment factor."}
          </p>
        )}
      </div>
      <p className="text-sm text-foreground-secondary">
        Carried over unchanged: transport allowance before DA, CGHS, CGEGIS, professional tax, rent and Tax Year 2026–27 tax
        slabs. No rounding to a pay matrix is applied, because none exists. Arrears are not calculated.
      </p>
    </section>
  );
}
