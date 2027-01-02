"use client";

import { WorksheetActions } from "@/components/salary-updates/WorksheetActions";
import { CompareTable, Stat, StatGrid } from "@/components/tools/fields";
import { balanceSentence, buildChecklist } from "@/lib/financial/form16/checklist";
import type { LineStatus, ReconInput, ReconLine, ReconResult, ReconSection } from "@/lib/financial/form16/reconcile";
import { formatInr } from "@/lib/format-inr";
import { CalculatorShare } from "@/components/sharing/CalculatorShare";
import { form16Cards } from "@/lib/sharing/calculator-cards";
import { ROUTES } from "@/lib/routes";

const money = (value: number) => formatInr(Math.round(value));
const optional = (value: number | null) => (value === null ? "Not entered" : money(value));

const STATUS: Record<LineStatus, { text: string; badge: string; card: string }> = {
  differs: { text: "Differs", badge: "bg-negative-bg text-negative", card: "border-negative" },
  match: { text: "Matches", badge: "bg-accent-light text-accent", card: "border-border" },
  unchecked: { text: "Not compared", badge: "bg-surface-subtle text-foreground-secondary", card: "border-border" },
};

const SECTIONS: ReconSection[] = [
  "Salary",
  "Exemptions and salary deductions",
  "Chapter VIII deductions",
  "Taxable income and tax",
  "Tax deducted (TDS)",
];

function LineCard({ line }: { line: ReconLine }) {
  const status = STATUS[line.status];
  return (
    <li data-line={line.id} data-status={line.status} className={`rounded-xl border bg-surface p-3 sm:p-4 ${status.card}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="min-w-0 text-sm font-semibold text-foreground">
          {line.label}
          {line.row ? <span className="ml-1 font-normal text-foreground-secondary">· {line.row}</span> : null}
        </h4>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${status.badge}`}>{status.text}</span>
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
        <div className="min-w-0">
          <dt className="text-xs text-foreground-secondary">Certificate</dt>
          <dd className="break-words font-mono font-semibold tabular-nums text-foreground">{optional(line.certificate)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-foreground-secondary">{line.compareLabel}</dt>
          <dd className="break-words font-mono font-semibold tabular-nums text-foreground">
            {line.compare === null ? "—" : money(line.compare)}
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-sm leading-relaxed text-foreground-secondary">{line.explanation}</p>
      {line.ask ? (
        <p className="mt-2 rounded-lg bg-surface-subtle p-2 text-sm text-foreground">
          <span className="font-semibold">Ask payroll:</span> {line.ask}
        </p>
      ) : null}
    </li>
  );
}

export function Form16Results({ input, result }: { input: ReconInput; result: ReconResult }) {
  const year = result.fullYear;
  const balance = year?.balance ?? null;
  const rounded = balance === null ? null : Math.round(balance);

  return (
    <section aria-labelledby="recon-results-heading" className="space-y-6 border-t border-border pt-6">
      <div className="space-y-3">
        <h2 id="recon-results-heading" className="text-lg font-semibold text-foreground">
          Reconciliation result
        </h2>
        <div aria-live="polite" data-testid="recon-summary">
          <StatGrid>
            <Stat label="Lines that differ" value={String(result.counts.differs)} tone={result.counts.differs > 0 ? "negative" : "neutral"} />
            <Stat label="Lines that match" value={String(result.counts.match)} tone="positive" />
            <Stat label="Not compared" value={String(result.counts.unchecked)} />
            <Stat
              label={rounded !== null && rounded < -10 ? "Estimated excess TDS" : "Estimated tax still payable"}
              value={rounded === null ? "—" : money(Math.abs(rounded) <= 10 ? 0 : Math.abs(rounded))}
              tone={rounded !== null && rounded > 10 ? "negative" : "neutral"}
              helper="Full-year estimate"
            />
          </StatGrid>
        </div>
        <p className="text-sm font-medium text-foreground" data-testid="balance-sentence">
          {result.unsupported ?? balanceSentence(balance)}
        </p>
        <CalculatorShare
          tool="form16-reconciliation"
          path={ROUTES.form16Reconciliation}
          cards={form16Cards(result.counts)}
        />
        {result.warnings.map((warning) => (
          <p key={warning} role="alert" className="rounded-lg bg-warning-bg p-3 text-sm text-warning">
            {warning}
          </p>
        ))}
      </div>

      {SECTIONS.map((section) => {
        const lines = result.lines.filter((line) => line.section === section);
        if (lines.length === 0) return null;
        return (
          <div key={section} className="space-y-3">
            <h3 className="text-base font-semibold text-foreground">{section}</h3>
            <ul className="space-y-3">
              {lines.map((line) => (
                <LineCard key={line.id} line={line} />
              ))}
            </ul>
          </div>
        );
      })}

      {year ? (
        <div className="space-y-3" data-testid="full-year">
          <h3 className="text-base font-semibold text-foreground">Your full year, recalculated (estimate)</h3>
          <p className="text-sm text-foreground-secondary">
            All salary from every employer, one standard deduction, then the slabs, rebate, surcharge and cess once.
            Deductions are taken from your figures within headline limits and are not proof of eligibility.
          </p>
          <CompareTable
            caption="Full-year tax estimate"
            columns={["Amount"]}
            rows={[
              { label: "Salary, all employers", values: [money(year.salary)] },
              { label: "Less exempt allowances", values: [money(year.exemptions)] },
              { label: "Less standard deduction", values: [money(year.standardDeduction)] },
              { label: "Less professional tax", values: [money(year.professionalTax)] },
              { label: "Less other salary deductions", values: [money(year.otherSalaryDeductions)] },
              { label: "Income under “Salaries”", values: [money(year.salaryIncome)] },
              { label: "Other income, net", values: [money(year.otherIncomeNet)] },
              { label: "Less Chapter VIII deductions", values: [money(year.chapterViii)] },
              { label: "Taxable income", values: [money(year.liability.taxableIncome)] },
              { label: "Tax on slabs", values: [money(year.liability.slabTax)] },
              { label: "Less rebate", values: [money(year.liability.rebate)] },
              { label: "Surcharge", values: [money(year.liability.surcharge)] },
              { label: "Health and education cess", values: [money(year.liability.cess)] },
              { label: "Less relief for arrears", values: [money(year.relief)] },
              { label: "Tax for the year", values: [money(year.taxForYear)] },
              { label: "Expected TDS from this employer", values: [money(year.expectedCurrentTds)] },
              { label: "Actual TDS from this employer", values: [optional(year.currentTds)] },
              { label: "Previous employer TDS", values: [money(year.previousTds)] },
              { label: "Other declared TDS and TCS", values: [money(year.otherTdsAndTcs)] },
              {
                label: rounded !== null && rounded < 0 ? "Excess deducted" : "Still payable",
                values: [rounded === null ? "Enter TDS" : money(Math.abs(rounded))],
              },
            ]}
          />
          <p className="text-xs text-foreground-muted">
            Interest on unpaid tax is not calculated. Capital gains and other special-rate income are not covered.
          </p>
        </div>
      ) : null}

      <div className="space-y-3">
        <h3 className="text-base font-semibold text-foreground">Your checklist</h3>
        <p className="text-sm text-foreground-secondary">
          Includes each difference and what to ask payroll. The file is made on your device and contains your figures, so
          store it carefully.
        </p>
        <WorksheetActions
          text={buildChecklist(input, result)}
          filename={input.kind === "form130" ? "form-130-checklist.txt" : "form-16-checklist.txt"}
          tool="form16-reconciliation"
        />
      </div>
    </section>
  );
}
