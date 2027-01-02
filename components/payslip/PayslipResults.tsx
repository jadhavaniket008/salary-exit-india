"use client";

import { useState } from "react";
import { EstimateBadge } from "@/components/calculators/EstimateBadge";
import { CompareTable, Stat, StatGrid } from "@/components/tools/fields";
import { Button, Card } from "@/components/ui";
import { formatInr } from "@/lib/format-inr";
import { formatPercent, formatSignedInr } from "@/lib/financial/money";
import type { ComparisonRow, PayslipAnalysis } from "@/lib/financial/payslip/analyse";

const STATUS_TEXT = { match: "Matches", mismatch: "Gap found", "not-checked": "Not checked" } as const;

function CheckRow({ title, status, detail }: { title: string; status: keyof typeof STATUS_TEXT; detail: string }) {
  const color = status === "match" ? "text-positive" : status === "mismatch" ? "text-negative" : "text-foreground-muted";
  return (
    <li className="space-y-1 border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <p className="flex flex-wrap justify-between gap-x-3 text-sm font-semibold text-foreground">
        <span>{title}</span>
        <span className={color}>{STATUS_TEXT[status]}</span>
      </p>
      <p className="text-sm text-foreground-secondary">{detail}</p>
    </li>
  );
}

function grossDetail({ gross }: PayslipAnalysis): string {
  if (gross.status === "not-checked") return "Enter earning lines and the printed gross pay to check this.";
  if (gross.status === "mismatch") {
    return `Earnings add to ${formatInr(gross.earningsTotal)}; printed gross is ${formatInr(gross.printedGross ?? 0)} (${formatSignedInr(gross.difference ?? 0)}).`;
  }
  const how = {
    all: "all earning lines",
    "after-loss-of-pay": "earnings after loss of pay",
    "excluding-reimbursements": "earnings without reimbursements",
    "excluding-reimbursements-after-loss-of-pay": "earnings without reimbursements, after loss of pay",
  }[gross.interpretation ?? "all"];
  return `Printed gross of ${formatInr(gross.printedGross ?? 0)} agrees with ${how}.`;
}

function netDetail({ net }: PayslipAnalysis): string {
  const sum = `${formatInr(net.grossUsed)} gross less ${formatInr(net.deductionsTotal)} deductions gives ${formatInr(net.computedNet)}.`;
  if (net.status === "not-checked") return `${sum} Enter the printed net pay to compare.`;
  const printed = ` Printed net pay is ${formatInr(net.printedNet ?? 0)}`;
  const gap = net.status === "mismatch" ? ` (${formatSignedInr(net.difference ?? 0)}).` : ".";
  return [`${sum}${printed}${gap}`, ...net.notes].join(" ");
}

function bankDetail({ bank }: PayslipAnalysis): string {
  if (bank.status === "not-checked") return "Enter the amount that reached your bank account to check this.";
  const base = `Bank credit ${formatInr(bank.bankCredit ?? 0)} against ${bank.referenceLabel} ${formatInr(bank.reference ?? 0)}`;
  if (bank.includesReimbursements) return `${base}: the extra equals your reimbursements.`;
  return bank.status === "match" ? `${base}.` : `${base} (${formatSignedInr(bank.difference ?? 0)}).`;
}

function pfDetail({ pf }: PayslipAnalysis): string {
  if (pf.status === "not-checked") return "Enter Basic (and DA, if any) to check PF.";
  const expected = `On Basic + DA of ${formatInr(pf.wage)}, 12% with the ${formatInr(pf.ceiling)} ceiling is ${formatInr(pf.expectedOnCeiling)} and 12% of the full amount is ${formatInr(pf.expectedOnFullWage)}.`;
  const verdict = {
    "not-deducted": "No employee PF was entered.",
    "matches-both": `Your ${formatInr(pf.entered)} matches both.`,
    "matches-ceiling": `Your ${formatInr(pf.entered)} matches the ceiling basis.`,
    "matches-full": `Your ${formatInr(pf.entered)} matches the full Basic + DA basis.`,
    differs: `Your ${formatInr(pf.entered)} matches neither. Payroll may use a different PF wage, rate or a part month.`,
  }[pf.status];
  return `${verdict} ${expected}`;
}

function Questions({ questions }: { questions: string[] }) {
  const [copyStatus, setCopyStatus] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(questions.map((q, i) => `${i + 1}. ${q}`).join("\n"));
      setCopyStatus("Copied.");
    } catch {
      setCopyStatus("Copying is not available here. Select the text instead.");
    }
  };
  return (
    <Card className="space-y-3 p-5">
      <h3 className="text-base font-semibold text-foreground">Questions to ask HR or payroll</h3>
      {questions.length === 0 ? (
        <p className="text-sm text-foreground-secondary">Nothing entered so far raises a question.</p>
      ) : (
        <>
          <ol className="list-inside list-decimal space-y-2 text-sm text-foreground-secondary">
            {questions.map((q) => (
              <li key={q} className="break-words">{q}</li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" className="min-h-11" onClick={copy}>
              Copy questions
            </Button>
            <span role="status" className="text-xs text-foreground-muted">{copyStatus}</span>
          </div>
        </>
      )}
    </Card>
  );
}

export function PayslipResults({ analysis }: { analysis: PayslipAnalysis }) {
  return (
    <section aria-labelledby="payslip-results-heading" aria-live="polite" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="payslip-results-heading" className="text-lg font-semibold text-foreground">
          Your payslip, checked
        </h2>
        <EstimateBadge variant="formula" />
      </div>

      <StatGrid>
        <Stat
          label={analysis.net.printedNet !== null ? "Net pay (printed)" : "Net pay (calculated)"}
          value={formatInr(analysis.net.printedNet ?? analysis.net.computedNet)}
          helper="This month"
          tone="positive"
        />
        <Stat label="Deductions" value={formatInr(analysis.net.deductionsTotal)} helper="This month" />
        <Stat
          label="Recurring gross, annualised"
          value={formatInr(analysis.annualisedRecurringGross)}
          helper={`${formatInr(analysis.recurringMonthly)} a month × 12, if this month is typical`}
        />
        <Stat
          label="One-time pay this month"
          value={formatInr(analysis.oneTimeEarnings)}
          helper={`Bonus and arrears. Reimbursements: ${formatInr(analysis.reimbursements)}`}
        />
      </StatGrid>

      <Card className="p-5">
        <h3 className="mb-3 text-base font-semibold text-foreground">Reconciliation</h3>
        <ul>
          <CheckRow title="Earnings to gross pay" status={analysis.gross.status} detail={grossDetail(analysis)} />
          <CheckRow title="Gross pay to net pay" status={analysis.net.status} detail={netDetail(analysis)} />
          <CheckRow title="Net pay to bank credit" status={analysis.bank.status} detail={bankDetail(analysis)} />
        </ul>
        <p className="mt-3 text-xs text-foreground-muted">Differences of up to ₹2 are treated as payroll rounding.</p>
      </Card>

      <Card className="space-y-2 p-5">
        <h3 className="text-base font-semibold text-foreground">Provident fund check</h3>
        <p className="text-sm text-foreground-secondary">{pfDetail(analysis)}</p>
        <p className="text-xs text-foreground-muted">
          The EPF wage ceiling is ₹25,000 from 17 September 2026 (₹15,000 before). September 2026 is split between the
          two.
        </p>
      </Card>

      {analysis.flags.length > 0 ? (
        <Card className="space-y-2 p-5">
          <h3 className="text-base font-semibold text-foreground">Things to check</h3>
          <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
            {analysis.flags.map((f) => (
              <li key={f.id}>{f.message}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      {analysis.components.length > 0 ? (
        <Card className="space-y-3 p-5">
          <h3 className="text-base font-semibold text-foreground">What each line means</h3>
          <dl className="space-y-3">
            {analysis.components.map((c) => (
              <div key={c.id}>
                <dt className="flex flex-wrap justify-between gap-x-3 text-sm font-medium text-foreground">
                  <span>{c.label}</span>
                  <span className="tabular-nums">{formatInr(c.amount)}</span>
                </dt>
                <dd className="mt-0.5 text-xs text-foreground-muted">
                  {c.recurrence === "recurring" ? "Recurring. " : c.recurrence === "one-time" ? "One-time. " : ""}
                  {c.explanation}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      ) : null}

      <Questions questions={analysis.questions} />
    </section>
  );
}

export function PayslipComparison({ rows }: { rows: ComparisonRow[] }) {
  return (
    <section aria-labelledby="payslip-compare-heading" className="space-y-3">
      <h2 id="payslip-compare-heading" className="text-lg font-semibold text-foreground">
        What changed between the two payslips
      </h2>
      <CompareTable
        caption="Change in each payslip line from the earlier payslip to this one"
        columns={["Earlier", "This one", "Change"]}
        rows={rows.map((r) => ({
          label: r.label,
          values: [
            formatInr(r.previous),
            formatInr(r.current),
            r.change === 0
              ? "No change"
              : `${formatSignedInr(r.change)}${r.percent === null ? "" : ` (${formatPercent(r.percent, 1)})`}`,
          ],
        }))}
      />
    </section>
  );
}
