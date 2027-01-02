"use client";

import Link from "next/link";
import { Button } from "@/components/ui";
import { CompareTable, Stat, StatGrid } from "@/components/tools/fields";
import { trackEvent } from "@/lib/analytics/events";
import { formatInr } from "@/lib/format-inr";
import { buildChecklistCsv, buildChecklistText } from "@/lib/financial/job-switch/checklist";
import type { EmployerView, JobSwitchInput, JobSwitchResult, RegimeOutcome } from "@/lib/financial/job-switch/engine";
import { ROUTES } from "@/lib/routes";
import { downloadBlob } from "@/lib/sharing/render";
import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { jobSwitchCards } from "@/lib/sharing/calculator-cards";

const money = (value: number) => formatInr(Math.round(value));

function balanceText(balance: number): string {
  const rounded = Math.round(balance);
  if (rounded > 0) return `${formatInr(rounded)} to pay`;
  if (rounded < 0) return `${formatInr(-rounded)} excess`;
  return "Nil";
}

function Headline({ outcome, months }: { outcome: RegimeOutcome; months: number }) {
  const balance = Math.round(outcome.balance);
  const title = balance > 0 ? "Estimated tax not covered by TDS" : balance < 0 ? "Estimated excess TDS" : "Estimated TDS matches your tax";
  const color = balance > 0 ? "text-negative" : "text-positive";
  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
      <p className="text-sm font-medium text-foreground-secondary">{title}</p>
      <p className={`mt-1 break-words font-mono text-3xl font-semibold tabular-nums ${color}`}>{money(Math.abs(balance))}</p>
      <p className="mt-2 text-sm text-foreground-secondary">
        {balance > 0
          ? outcome.additionalPerMonth !== null
            ? `About ${money(outcome.additionalPerMonth)} of extra TDS in each of the ${months} remaining payroll months would cover it.`
            : "No payroll months are left, so plan to pay this yourself with your return."
          : balance < 0
            ? "Your current employer can adjust later deductions for its own excess; anything left is claimed through your return."
            : "On these figures, no extra deduction is needed."}
      </p>
      <p className="mt-2 text-xs text-foreground-muted">
        {outcome.regime === "new" ? "New" : "Old"} regime · Tax Year 2026–27 · Estimate, not a tax computation or filing
      </p>
    </div>
  );
}

function Why({ outcome, otherIncomeEffect }: { outcome: RegimeOutcome; otherIncomeEffect: number }) {
  const s = outcome.separate;
  const extraStandardDeduction = s.standardDeductionTotal - outcome.standardDeduction;
  const rebates = s.rows.filter((r) => r.rebate > 0 && r.salary > 0).length;
  const paying = s.rows.filter((r) => r.salary > 0).length;
  return (
    <section aria-labelledby="why-heading" className="space-y-3">
      <h2 id="why-heading" className="text-lg font-semibold text-foreground">Each employer alone versus everything together</h2>
      <CompareTable
        caption="Tax worked out separately by employer compared with one combined calculation"
        columns={["Taxable", "Std. deduction", "Tax"]}
        rows={[
          ...s.rows.map((r) => ({ label: r.label, values: [money(r.taxableIncome), money(r.standardDeduction), money(r.tax)] })),
          { label: "Added separately", values: ["—", money(s.standardDeductionTotal), money(s.taxTotal)] },
          {
            label: "All salary together",
            values: [
              money(Math.max(0, outcome.salaryIncome - outcome.standardDeduction - outcome.deductions)),
              money(outcome.standardDeduction),
              money(s.combinedSalaryOnlyTax),
            ],
          },
        ]}
      />
      {paying > 1 ? (
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          {s.gap >= 1 ? (
            <li>Calculating each salary on its own misses {money(s.gap)} of tax on the combined salary.</li>
          ) : (
            <li>On these figures, separate calculations do not miss any tax.</li>
          )}
          {extraStandardDeduction >= 1 ? (
            <li>Separate calculations take {money(extraStandardDeduction)} of extra standard deduction. The law allows it once.</li>
          ) : null}
          <li>Each separate calculation starts again at the nil and lowest slabs.</li>
          {rebates > 0 ? (
            <li>{rebates} of the separate calculations use a rebate. The rebate depends on your total income for the year.</li>
          ) : null}
          {Math.abs(otherIncomeEffect) >= 1 ? (
            <li>Your other income adds a further {money(otherIncomeEffect)} of tax.</li>
          ) : null}
        </ul>
      ) : null}
      <p className="text-xs text-foreground-muted">
        “Alone” means tax on only the salary that employer paid or will pay, with its own exemptions. Your other claims are
        counted once, under the current employer. Real payrolls project a full year and may have deducted more or less.
      </p>
    </section>
  );
}

function DeclareComparison({ outcome }: { outcome: RegimeOutcome }) {
  const { asEntered, noneDeclared, allDeclared } = outcome.scenarios;
  const same = (a: EmployerView, b: EmployerView) => a.employerTax === b.employerTax && a.totalTds === b.totalTds;
  const views = [
    ...(same(asEntered, noneDeclared) || same(asEntered, allDeclared) ? [] : [{ name: "As ticked", view: asEntered }]),
    { name: "Not declared", view: noneDeclared },
    { name: "All declared", view: allDeclared },
  ];
  const row = (label: string, pick: (v: EmployerView) => string) => ({ label, values: views.map((v) => pick(v.view)) });
  return (
    <section aria-labelledby="declare-heading" className="space-y-3">
      <h2 id="declare-heading" className="text-lg font-semibold text-foreground">If you declare, and if you do not</h2>
      <CompareTable
        caption="Modelled current-employer TDS with and without a Form 122 declaration"
        columns={views.map((v) => v.name)}
        rows={[
          row("Tax your employer works to", (v) => money(v.employerTax)),
          row("TDS per month left", (v) => (v.monthlyTds === null ? "No payroll left" : money(v.monthlyTds))),
          row("TDS for the year", (v) => money(v.totalTds)),
          row("After the year", (v) => balanceText(v.balance)),
        ]}
      />
      <p className="text-xs text-foreground-muted">
        Modelled: the employer spreads its remaining tax evenly over the months left. It does not use the monthly TDS you
        typed. “All declared” also includes your other income and its TDS.
      </p>
    </section>
  );
}

function RegimeComparison({ result }: { result: JobSwitchResult }) {
  const { new: fresh, old } = result.regimes;
  const outcomes = [fresh, old].filter((o): o is RegimeOutcome => o !== null);
  return (
    <section aria-labelledby="regime-heading" className="space-y-3">
      <h2 id="regime-heading" className="text-lg font-semibold text-foreground">Old and new regime on the same figures</h2>
      <CompareTable
        caption="Combined tax under each regime"
        columns={outcomes.map((o) => (o.regime === "new" ? "New" : "Old"))}
        rows={[
          { label: "Taxable income", values: outcomes.map((o) => money(o.taxableIncome)) },
          { label: "Tax for the year", values: outcomes.map((o) => money(o.liability)) },
          { label: "After the year", values: outcomes.map((o) => balanceText(o.balance)) },
          {
            label: "Extra TDS per month",
            values: outcomes.map((o) => (o.additionalPerMonth === null ? "—" : money(o.additionalPerMonth))),
          },
        ]}
      />
      <p className="text-xs text-foreground-muted">
        {old
          ? "Old-regime figures use only the exemptions and deductions you entered. Changing regime for TDS depends on your employer’s process."
          : "Old-regime slabs for people aged 60 or more are not modelled."}
      </p>
    </section>
  );
}

export function JobSwitchResults({ input, result }: { input: JobSwitchInput; result: JobSwitchResult }) {
  const outcome = result.selected;
  const otherIncomeEffect = outcome.liability - outcome.separate.combinedSalaryOnlyTax;

  const download = (format: "txt" | "csv") => {
    const content = format === "txt" ? buildChecklistText(input, result) : `\uFEFF${buildChecklistCsv(input, result)}`;
    downloadBlob(
      new Blob([content], { type: format === "txt" ? "text/plain;charset=utf-8" : "text/csv;charset=utf-8" }),
      `salaryexit-job-switch-checklist.${format}`,
    );
    trackEvent("report_downloaded", { tool: "job-switch-tax", format }, { once: true });
  };

  return (
    <div className="space-y-6">
      <div aria-live="polite" className="space-y-3">
        <Headline outcome={outcome} months={result.remainingMonths} />
        {result.warnings.length > 0 ? (
          <ul className="space-y-1 rounded-xl border border-border-strong bg-surface-subtle p-3 text-sm text-foreground">
            {result.warnings.map((w) => (
              <li key={w}>Note: {w}</li>
            ))}
          </ul>
        ) : null}
        <StatGrid>
          <Stat label="Combined income" value={money(result.combinedIncome)} helper="All employers plus other income" />
          <Stat label="Tax for the year" value={money(outcome.liability)} helper={`On ${money(outcome.taxableIncome)} taxable, with cess`} />
          <Stat label="TDS and TCS so far" value={money(outcome.tdsSoFar)} />
          <Stat
            label="Further TDS expected"
            value={money(outcome.futureTds)}
            helper={outcome.futureTdsIsModelled ? "Modelled from what you declared" : "At your monthly figure"}
          />
          <Stat label="Payroll months left" value={String(result.remainingMonths)} />
          <Stat
            label="Total TDS needed per month"
            value={outcome.requiredMonthlyTds === null ? "—" : money(outcome.requiredMonthlyTds)}
            helper="To finish the year fully paid"
          />
        </StatGrid>
      </div>

      <CalculatorShare
        tool="job-switch-tax"
        path={ROUTES.jobSwitchTaxCalculator}
        cards={jobSwitchCards({
          liability: outcome.liability,
          tdsSoFar: outcome.tdsSoFar,
          futureTds: outcome.futureTds,
          illustrative: false,
        })}
      />

      <Why outcome={outcome} otherIncomeEffect={otherIncomeEffect} />
      <DeclareComparison outcome={outcome} />
      <RegimeComparison result={result} />

      <section aria-labelledby="checklist-heading" className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <h2 id="checklist-heading" className="text-lg font-semibold text-foreground">Payroll checklist</h2>
        <p className="text-sm text-foreground-secondary">
          A personal worksheet with your figures and next steps, made in your browser. It is not an official or filed form.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button className="min-h-11" onClick={() => download("txt")}>Download text</Button>
          <Button className="min-h-11" variant="secondary" onClick={() => download("csv")}>Download CSV</Button>
          <Link
            href={ROUTES.previousEmployerDeclaration}
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-accent underline underline-offset-2"
          >
            Prepare Form 122 details
          </Link>
        </div>
      </section>
    </div>
  );
}
