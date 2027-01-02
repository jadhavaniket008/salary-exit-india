"use client";

import { EstimateBadge } from "@/components/calculators/EstimateBadge";
import { ShareResultPanel } from "@/components/sharing/ShareResultPanel";
import { CompareTable, Stat, StatGrid } from "@/components/tools/fields";
import { formatInr } from "@/lib/format-inr";
import { formatPercent } from "@/lib/financial/money";
import type { GovSalaryInput, GovSalaryResult } from "@/lib/financial/government/salary";
import { isLevelOfficial } from "@/lib/financial/government/pay-matrix";
import { governmentShareCard, governmentShareCardWithAmounts } from "@/lib/financial/government/share";
import { ROUTES } from "@/lib/routes";
import { StatusTag } from "./StatusTag";

export function SalaryResult({ input, result, usesMatrix, illustrative = false }: { input: GovSalaryInput; result: GovSalaryResult; usesMatrix: boolean; illustrative?: boolean }) {
  const hypotheticalDa = input.daPercent !== 63 && input.daPercent !== 60;
  const rows: [string, number][] = [
    ["Basic pay", result.basicPay],
    [`Dearness allowance (${formatPercent(result.daPercent)})`, result.da],
    [`HRA (${formatPercent(result.hraPercent)}${result.hraAtMinimum ? ", minimum applied" : ""})`, result.hra],
    ["Transport allowance", result.transportBase],
    ["DA on transport allowance", result.transportDa],
    ["Other allowances", result.otherAllowances],
    ["Gross pay", result.gross],
    ["Your NPS/UPS share (10%)", result.employeePension],
    ["CGHS", result.cghs],
    ["CGEGIS", result.cgegis],
    ["Professional tax", result.professionalTax],
    ["Other deductions", result.otherDeductions],
    [`Income tax (${input.regime} regime)`, result.monthlyTax],
    ["Total deductions", result.totalDeductions],
    ["Take-home", result.takeHome],
  ];

  const unconfirmed = [
    result.transportBase > 0 && !result.transportConfirmed
      ? "Transport allowance: from a third-party copy of the 2017 order, or your own figure."
      : null,
    result.cghs > 0 ? "CGHS: subscription rates were read only in third-party copies." : null,
    result.cgegis > 0 ? "CGEGIS: the rates date from 1990; that they still apply, and the group mapping, are unconfirmed." : null,
    usesMatrix && !isLevelOfficial(input.level) ? "Level 13 matrix column: third-party copy of the 2017 amendment." : null,
  ].filter((note): note is string => note !== null);

  return (
    <section aria-labelledby="gov-result-heading" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="gov-result-heading" className="text-lg font-semibold text-foreground">Your monthly estimate</h2>
        <EstimateBadge />
        <StatusTag status={hypotheticalDa ? "hypothetical" : "existing"} />
      </div>

      <div aria-live="polite" className="space-y-3">
        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
          <p className="text-sm text-foreground-secondary">Estimated take-home per month · Tax Year 2026–27 · {input.regime} regime</p>
          <p className={`mt-1 break-words font-mono text-3xl font-semibold tabular-nums ${result.takeHome < 0 ? "text-negative" : "text-positive"}`}>
            {formatInr(result.takeHome)}
          </p>
          {result.takeHome < 0 ? <p className="mt-1 text-sm text-negative">The deductions entered are larger than the pay.</p> : null}
        </div>
        <StatGrid>
          <Stat label="Gross pay per month" value={formatInr(result.gross)} />
          <Stat label="Deductions per month" value={formatInr(result.totalDeductions)} />
          <Stat label="Take-home per year" value={formatInr(result.annual.takeHome)} />
          <Stat label="Income tax per year" value={formatInr(result.annual.tax)} />
        </StatGrid>
      </div>

      <CompareTable
        caption="Monthly earnings and deductions"
        columns={["Per month"]}
        rows={rows.map(([label, value]) => ({ label, values: [formatInr(value)] }))}
      />

      <div className="space-y-2 rounded-xl border border-border bg-surface p-4 text-sm text-foreground-secondary">
        {result.governmentPension > 0 ? (
          <p>
            The Government also puts about {formatInr(result.governmentPension)} a month into your pension account
            {result.poolContribution > 0 ? `, plus an estimated ${formatInr(result.poolContribution)} into the UPS pool` : ""}. This is not part of take-home.
          </p>
        ) : null}
        {unconfirmed.length > 0 ? (
          <div>
            <p className="font-medium text-foreground">Unconfirmed in this result (editable)</p>
            <ul className="list-inside list-disc">
              {unconfirmed.map((note) => <li key={note}>{note}</li>)}
            </ul>
          </div>
        ) : null}
        <p>
          Tax repeats this month’s pay for 12 months and treats transport allowance as fully taxable
          (standard deduction {formatInr(result.annual.standardDeduction)}, taxable income {formatInr(result.annual.taxableIncome)}
          {result.annual.hraExemption > 0 ? `, HRA exemption ${formatInr(result.annual.hraExemption)}` : ""}).
          Arrears, bonus, leave travel concession, other allowances paid yearly and DA or increment changes during the year are not included.
        </p>
      </div>

      <ShareResultPanel
        tool="government-salary"
        path={ROUTES.governmentSalary}
        card={{ ...governmentShareCard(result), ...(illustrative ? { badge: "Illustrative" as const } : {}) }}
        cardWithAmounts={{ ...governmentShareCardWithAmounts(result), ...(illustrative ? { badge: "Illustrative" as const } : {}) }}
      />
    </section>
  );
}
