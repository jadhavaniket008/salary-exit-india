"use client";

import { EstimateBadge } from "@/components/calculators/EstimateBadge";
import { CompareTable, Disclosure, Stat, StatGrid } from "@/components/tools/fields";
import { recoveryText, signedPercent } from "@/lib/financial/relocation/share-cards";
import type { BreakEven, Comparison, ReverseResult, SensitivityRow } from "@/lib/financial/relocation/simulator";
import { formatSignedInr } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";

const ASSUMPTIONS = [
  "Tax Year 2026–27 rules; salary is the only income.",
  "Basic is 40% of CTC (or of fixed gross). Employer PF and gratuity accrual sit inside CTC; employee PF is 12% on Basic capped at ₹25,000 a month.",
  "Monthly surplus uses fixed pay only, with tax spread evenly. Annual surplus adds expected variable after tax.",
  "Commute is cost per office day × days a week × 52 ÷ 12. All other costs are exactly what you entered and stay flat for three years.",
  "Break-even CTC keeps your current monthly surplus from fixed pay alone, using the destination’s regime, professional tax and variable share. It ignores any actual take-home you typed for B.",
  "Reimbursement is assumed to offset moving costs tax-free and never exceed them. Check how your employer taxes it; if it is paid later, you need more cash up front.",
  "The joining bonus is taxed on top of salary in year one. Any clawback is not modelled.",
  "The refundable deposit is cash you need, not an expense. Recovery time uses the annual surplus gain averaged over 12 months.",
  "Three-year view: no raises unless you enter one, current tax rules throughout, no inflation or investment returns.",
];

function Verdict({ breakEven, nameA, nameB, detail }: { breakEven: BreakEven; nameA: string; nameB: string; detail: string }) {
  return (
    <div aria-live="polite" className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <EstimateBadge />
        <span className="text-xs text-foreground-muted">Tax Year 2026–27</span>
      </div>
      <p className="mt-3 text-sm text-foreground-secondary">
        To keep the same monthly surplus as {nameA}, you need about this CTC in {nameB}:
      </p>
      <p className="mt-1 break-words font-mono text-3xl font-semibold tabular-nums text-positive">
        {breakEven.annualCtc === null ? "Beyond this tool" : formatInr(breakEven.annualCtc)}
      </p>
      <p className="mt-2 text-sm text-foreground">
        {breakEven.hikePercent === null ? "" : `${signedPercent(breakEven.hikePercent)} against your current CTC. `}
        That is {formatInr(breakEven.monthlyTakeHome)} monthly take-home.
      </p>
      <p className="mt-1 text-sm text-foreground-secondary">{detail}</p>
    </div>
  );
}

function SensitivityTable({ caption, rows, names }: { caption: string; rows: SensitivityRow[]; names: [string, string] }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-foreground">{caption}</h3>
      <CompareTable
        caption={caption}
        columns={[names[0], names[1], "B − A"]}
        rows={rows.map((r) => ({
          label: r.label,
          values: [formatInr(r.annualSurplusA), formatInr(r.annualSurplusB), formatSignedInr(r.difference)],
        }))}
      />
    </div>
  );
}

export function ComparisonResults({ result, nameA, nameB }: { result: Comparison; nameA: string; nameB: string }) {
  const { a, b, relocation } = result;
  const names: [string, string] = [nameA, nameB];
  const tone = (value: number) => (value < 0 ? "negative" : "positive");
  const offered = result.monthlySurplusDifference;

  return (
    <div className="space-y-6">
      <Verdict
        breakEven={result.breakEven}
        nameA={nameA}
        nameB={nameB}
        detail={
          Math.round(offered) === 0
            ? `The pay entered for ${nameB} keeps your monthly surplus unchanged.`
            : `The pay entered for ${nameB} leaves ${formatInr(Math.abs(offered))} a month ${offered > 0 ? "more" : "less"}.`
        }
      />

      <CompareTable
        caption="Take-home, spending and surplus"
        columns={[nameA, nameB]}
        rows={[
          { label: "CTC", values: [formatInr(a.ctcEquivalent), formatInr(b.ctcEquivalent)] },
          { label: "Monthly take-home", values: [formatInr(a.monthlyTakeHome), formatInr(b.monthlyTakeHome)] },
          { label: "Monthly spend", values: [formatInr(a.monthlySpend), formatInr(b.monthlySpend)] },
          { label: "of which commute", values: [formatInr(a.monthlyCommute), formatInr(b.monthlyCommute)] },
          { label: "Monthly surplus", values: [formatInr(a.monthlySurplus), formatInr(b.monthlySurplus)] },
          { label: "Variable after tax, yearly", values: [formatInr(a.annualVariableNet), formatInr(b.annualVariableNet)] },
          { label: "Annual surplus", values: [formatInr(a.annualSurplus), formatInr(b.annualSurplus)] },
        ]}
      />
      {a.monthlySurplus < 0 || b.monthlySurplus < 0 ? (
        <p role="note" className="text-sm font-medium text-negative">
          A negative surplus means the costs entered are higher than take-home pay.
        </p>
      ) : null}

      <StatGrid>
        <Stat label="Salary difference (CTC, B − A)" value={formatSignedInr(result.salaryDifference)} helper={signedPercent(result.salaryChangePercent)} />
        <Stat label="Monthly savings difference" value={formatSignedInr(result.monthlySurplusDifference)} tone={tone(result.monthlySurplusDifference)} helper="Fixed pay only" />
        <Stat label="Recurring annual benefit" value={formatSignedInr(result.recurringAnnualBenefit)} tone={tone(result.recurringAnnualBenefit)} helper="Includes expected variable" />
        <Stat label={`First-year surplus, ${nameB}`} value={formatInr(relocation.firstYearSurplus)} tone={tone(relocation.firstYearSurplus)} helper="After moving costs, plus joining bonus" />
      </StatGrid>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Moving cash</h3>
        <StatGrid>
          <Stat label="Initial cash required" value={formatInr(relocation.initialCashRequired)} helper="Deposit plus one-time costs, less reimbursement" />
          <Stat label="Recovery time" value={recoveryText(relocation.recoveryMonths)} helper="Deposit excluded; you get it back" />
          <Stat label="Refundable deposit" value={formatInr(relocation.refundableDeposit)} helper="Not an expense" />
          <Stat
            label="One-time costs after reimbursement"
            value={formatInr(relocation.netMovingCost)}
            helper={`${formatInr(relocation.oneTimeExpense)} costs, ${formatInr(relocation.reimbursementApplied)} reimbursed`}
          />
          {relocation.joiningBonusGross > 0 ? (
            <Stat label="Joining bonus after tax" value={formatInr(relocation.joiningBonusNet)} helper={`${formatInr(relocation.joiningBonusTax)} extra tax`} />
          ) : null}
        </StatGrid>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Three-year surplus</h3>
        <CompareTable
          caption="Surplus by year"
          columns={[nameA, nameB, "B − A"]}
          rows={[
            ...result.years.map((y) => ({
              label: `Year ${y.year}`,
              values: [formatInr(y.a), formatInr(y.b), formatSignedInr(y.b - y.a)],
            })),
            {
              label: "3-year total",
              values: [
                formatInr(result.years[2].cumulativeA),
                formatInr(result.years[2].cumulativeB),
                formatSignedInr(result.years[2].cumulativeB - result.years[2].cumulativeA),
              ],
            },
          ]}
        />
      </div>

      <SensitivityTable caption="If rent in B changes (annual surplus)" rows={result.rentSensitivity} names={names} />
      <SensitivityTable caption="If variable pay changes (annual surplus)" rows={result.variableSensitivity} names={names} />

      <Disclosure title="Assumptions used">
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          {ASSUMPTIONS.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </Disclosure>
    </div>
  );
}

export function ReverseResults({ result, nameA, nameB }: { result: ReverseResult; nameA: string; nameB: string }) {
  return (
    <div className="space-y-6">
      <Verdict
        breakEven={result.breakEven}
        nameA={nameA}
        nameB={nameB}
        detail="The CTC includes the variable share you entered, but only fixed pay counts toward take-home. Moving costs and deposit are not included."
      />
      <CompareTable
        caption="Current position and destination costs"
        columns={[nameA, nameB]}
        rows={[
          { label: "Monthly take-home needed", values: [formatInr(result.current.monthlyTakeHome), formatInr(result.breakEven.monthlyTakeHome)] },
          { label: "Monthly spend", values: [formatInr(result.current.monthlySpend), formatInr(result.destinationMonthlySpend)] },
          { label: "Monthly surplus", values: [formatInr(result.current.monthlySurplus), formatInr(result.breakEven.monthlyTakeHome - result.destinationMonthlySpend)] },
        ]}
      />
      <Disclosure title="Assumptions used">
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          {ASSUMPTIONS.slice(0, 5).map((line) => <li key={line}>{line}</li>)}
        </ul>
      </Disclosure>
    </div>
  );
}
