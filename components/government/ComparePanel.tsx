"use client";

import { useEffect } from "react";
import { CompareTable } from "@/components/tools/fields";
import { formatInr } from "@/lib/format-inr";
import { formatSignedInr } from "@/lib/financial/money";
import { parseGovForm, type GovFormValues } from "@/lib/financial/government/form";
import type { PayLevel } from "@/lib/financial/government/pay-matrix";
import { computeGovernmentSalary, type GovSalaryResult } from "@/lib/financial/government/salary";
import { CellField, LevelField } from "./LevelCellFields";
import { StatusTag } from "./StatusTag";

export type CompareSelection = { level: PayLevel | ""; cell: string };
export type CompareValues = { a: CompareSelection; b: CompareSelection };

const ROWS: [string, (r: GovSalaryResult) => number][] = [
  ["Basic pay", (r) => r.basicPay],
  ["DA", (r) => r.da],
  ["HRA", (r) => r.hra],
  ["Transport + DA", (r) => r.transportBase + r.transportDa],
  ["Gross pay", (r) => r.gross],
  ["NPS/UPS share", (r) => r.employeePension],
  ["CGHS + CGEGIS", (r) => r.cghs + r.cgegis],
  ["Income tax", (r) => r.monthlyTax],
  ["Take-home", (r) => r.takeHome],
  ["Take-home a year", (r) => r.annual.takeHome],
];

/** Suggested TA, CGHS and CGEGIS are used so each level gets its own rates. */
function resultFor(form: GovFormValues, selection: CompareSelection): GovSalaryResult | null {
  const parsed = parseGovForm({
    ...form,
    paySource: "matrix",
    level: selection.level,
    cell: selection.cell,
    transportOverride: "",
    cghsOverride: "",
    cgegisOverride: "",
    cgegisChoice: form.cgegisChoice === "none" ? "none" : "auto",
  });
  return parsed.value ? computeGovernmentSalary(parsed.value) : null;
}

export function ComparePanel({ form, values, onChange, onCompared }: {
  form: GovFormValues;
  values: CompareValues;
  onChange: (values: CompareValues) => void;
  onCompared: () => void;
}) {
  const a = resultFor(form, values.a);
  const b = resultFor(form, values.b);
  const compared = a !== null && b !== null;

  useEffect(() => {
    if (compared) onCompared();
  }, [compared, onCompared]);

  return (
    <section aria-labelledby="gov-compare-heading" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="gov-compare-heading" className="text-lg font-semibold text-foreground">Compare two levels or cells</h2>
        <StatusTag status="existing" />
      </div>
      <p className="text-sm text-foreground-secondary">
        Useful for a promotion or increment. City, DA, pension scheme and tax settings come from the Salary view. Suggested
        (unconfirmed) transport allowance, CGHS and CGEGIS are applied for each level; your own amounts for those are not used here.
        This is not a pay-fixation calculation.
      </p>
      {(["a", "b"] as const).map((side) => (
        <fieldset key={side} className="rounded-xl border border-border p-3">
          <legend className="px-1 text-sm font-semibold text-foreground">Option {side.toUpperCase()}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <LevelField
              id={`gov-compare-level-${side}`}
              label="Pay level"
              value={values[side].level}
              onChange={(level) => onChange({ ...values, [side]: { level, cell: "1" } })}
            />
            <CellField
              id={`gov-compare-cell-${side}`}
              label="Cell"
              level={values[side].level}
              value={values[side].cell}
              onChange={(cell) => onChange({ ...values, [side]: { ...values[side], cell } })}
            />
          </div>
        </fieldset>
      ))}
      <div aria-live="polite">
        {a && b ? (
          <CompareTable
            caption="Monthly comparison of option A and option B"
            columns={["A", "B", "B − A"]}
            rows={ROWS.map(([label, pick]) => ({
              label,
              values: [formatInr(pick(a)), formatInr(pick(b)), formatSignedInr(pick(b) - pick(a))],
            }))}
          />
        ) : (
          <p className="rounded-xl border border-border bg-surface p-4 text-sm text-foreground-secondary">
            Choose a pay level for both options to see the difference. Check the Salary view if an entry there is invalid.
          </p>
        )}
      </div>
    </section>
  );
}
