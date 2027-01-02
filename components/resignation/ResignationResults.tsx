"use client";

import { useState } from "react";
import Link from "next/link";
import { EstimateBadge } from "@/components/calculators/EstimateBadge";
import { ShareResultPanel } from "@/components/sharing/ShareResultPanel";
import { CompareTable, Disclosure, SelectField, Stat, StatGrid } from "@/components/tools/fields";
import { trackEvent } from "@/lib/analytics/events";
import {
  formatRunway,
  HORIZON_MONTHS,
  SCENARIO_IDS,
  type ResignationInput,
  type ResignationPlan,
  type ScenarioId,
  type ScenarioResult,
} from "@/lib/financial/resignation/engine";
import { monthLabel } from "@/lib/financial/resignation/months";
import { resignationShareCard } from "@/lib/financial/resignation/share";
import { ROUTES } from "@/lib/routes";
import { inr, SCENARIO_LABELS } from "./display";
import { RunwayChart } from "./RunwayChart";

type Props = {
  plan: ResignationPlan;
  input: ResignationInput;
  startMonth: string | null;
  illustrative: boolean;
};

const HEADLINE: readonly ScenarioId[] = ["conservative", "expected", "stress"];

function runsOut(result: ScenarioResult, startMonth: string | null): string {
  return result.runway.kind === "exhausted" ? monthLabel(startMonth, result.runway.exhaustionMonth) : "—";
}

function warningsFor(plan: ResignationPlan, input: ResignationInput, startMonth: string | null): string[] {
  const warnings: string[] = [];
  const belowReserve = input.emergencyReserve - input.liquidSavings;
  if (belowReserve > 0) {
    warnings.push(`Your liquid savings are ${inr(belowReserve)} below the emergency reserve you want to preserve.`);
  }
  if (plan.initialCosts > 0 && plan.cashAfterInitialCosts < 0) {
    warnings.push(
      `Exit costs and one-time expenses exceed confirmed cash by ${inr(-plan.cashAfterInitialCosts)}. Money not yet confirmed would have to cover the difference in the first month.`
    );
  }
  const expected = plan.scenarios.expected.runway;
  if (plan.estimatedSettlement > 0 && expected.kind === "exhausted" && expected.exhaustionMonth < input.settlementMonth) {
    warnings.push(
      `In the expected case, cash runs short in ${monthLabel(startMonth, expected.exhaustionMonth)}, before the settlement arrives in ${monthLabel(startMonth, input.settlementMonth)}. Runway stops at the first short month.`
    );
  }
  if (input.newJobStartMonth !== null && input.newJobStartMonth <= input.breakMonths) {
    warnings.push(
      `The new job starts in ${monthLabel(startMonth, input.newJobStartMonth)}, before your ${input.breakMonths}-month break ends. The expected case counts that income.`
    );
  }
  return warnings;
}

function requiredHelper(required: number, liquid: number): string {
  const gap = required - liquid;
  return gap > 0.5
    ? `${inr(gap)} more than your liquid savings`
    : "Within your liquid savings, reserve included";
}

export function ResignationResults({ plan, input, startMonth, illustrative }: Props) {
  const [chartScenario, setChartScenario] = useState<ScenarioId>("expected");
  const selected = plan.scenarios[chartScenario];
  const settlementRow = selected.rows.find((row) => row.settlementIn > 0);
  const shownMonths = Math.min(
    HORIZON_MONTHS,
    Math.max(
      12,
      input.breakMonths,
      selected.runway.kind === "exhausted" ? selected.runway.exhaustionMonth + 3 : 0,
      settlementRow ? settlementRow.month + 1 : 0,
      input.newJobStartMonth !== null ? input.newJobStartMonth + 1 : 0
    )
  );
  const rows = selected.rows.slice(0, shownMonths);
  const warnings = warningsFor(plan, input, startMonth);
  const change = plan.netBurnChange;
  const burnText = (burn: number) => (burn < 0 ? `${inr(-burn)} surplus` : inr(burn));

  return (
    <section aria-labelledby="runway-results-heading" className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="runway-results-heading" className="text-lg font-semibold text-foreground">
          Your estimated runway
        </h2>
        <EstimateBadge />
        {illustrative ? <span className="text-xs font-medium text-warning">Illustrative example, fictional figures</span> : null}
      </div>

      <div aria-live="polite">
        <dl className="grid gap-3 sm:grid-cols-3">
          {HEADLINE.map((id) => {
            const result = plan.scenarios[id];
            return (
              <Stat
                key={id}
                label={SCENARIO_LABELS[id]}
                value={formatRunway(result.runway)}
                helper={
                  result.runway.kind === "exhausted"
                    ? `Cash runs short in ${runsOut(result, startMonth)}`
                    : "No short month within 10 years"
                }
                tone={result.runway.kind === "exhausted" ? "neutral" : "positive"}
              />
            );
          })}
        </dl>
      </div>
      <ul className="space-y-1 text-xs text-foreground-secondary">
        <li>Conservative: confirmed cash only. No settlement, break income or new job income.</li>
        <li>Expected: uncertain money and income arrive in the months you chose.</li>
        <li>
          Stress: settlement {input.stressDelayMonths} month(s) later and monthly expenses{" "}
          {input.stressExpenseIncreasePercent}% higher.
        </li>
      </ul>

      {warnings.length > 0 ? (
        <ul className="space-y-2 rounded-xl border border-border bg-warning-bg p-4 text-sm text-warning">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}

      <StatGrid>
        <Stat
          label="Confirmed available cash"
          value={inr(plan.confirmedCash)}
          helper="Liquid savings minus reserve, plus confirmed receivables"
          tone={plan.confirmedCash < 0 ? "negative" : "neutral"}
        />
        <Stat
          label="Estimated additional settlement"
          value={inr(plan.estimatedSettlement)}
          helper={
            plan.estimatedSettlement > 0
              ? `Uncertain; counted from ${monthLabel(startMonth, input.settlementMonth)}`
              : "None entered"
          }
        />
        <Stat label="Initial costs" value={inr(plan.initialCosts)} helper="Exit costs and one-time expenses, month 1" />
        <Stat
          label="Monthly net burn"
          value={burnText(plan.netBurnAtStart)}
          helper={
            change
              ? `From ${monthLabel(startMonth, change.month)}: ${burnText(change.netBurn)}`
              : `Monthly expenses ${inr(plan.monthlyExpenses)}`
          }
        />
      </StatGrid>
      {input.restrictedSavings > 0 ? (
        <p className="text-sm text-foreground-secondary">
          Restricted savings of {inr(input.restrictedSavings)} are not counted in any scenario.
        </p>
      ) : null}

      <div className="space-y-3">
        <h3 className="text-base font-semibold text-foreground">Savings needed for a {input.breakMonths}-month break</h3>
        <StatGrid>
          <Stat
            label="Expected case"
            value={inr(plan.requiredSavingsExpected)}
            helper={requiredHelper(plan.requiredSavingsExpected, input.liquidSavings)}
          />
          <Stat
            label="Conservative case"
            value={inr(plan.requiredSavingsConservative)}
            helper={requiredHelper(plan.requiredSavingsConservative, input.liquidSavings)}
          />
        </StatGrid>
        <p className="text-xs text-foreground-muted">
          Liquid savings you would need at the start, including the reserve of {inr(input.emergencyReserve)}.
        </p>
      </div>

      <div className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">All scenarios</h3>
        <CompareTable
          caption="Runway and first short month for each scenario"
          columns={["Runway", "Runs short"]}
          rows={SCENARIO_IDS.map((id) => ({
            label: SCENARIO_LABELS[id],
            values: [formatRunway(plan.scenarios[id].runway), runsOut(plan.scenarios[id], startMonth)],
          }))}
        />
        <p className="text-xs text-foreground-muted">
          “No new job”, delay and expense scenarios each change one thing in the expected case. Expense changes apply to
          all monthly expenses, including EMI and insurance, which you may not be able to reduce.
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-semibold text-foreground">Month-by-month cash flow</h3>
        <SelectField<ScenarioId>
          id="resignation-chart-scenario"
          label="Scenario to chart"
          value={chartScenario}
          onChange={(value) => {
            setChartScenario(value);
            trackEvent("scenario_compared", { tool: "resignation" }, { once: true });
          }}
          options={SCENARIO_IDS.map((id) => ({ value: id, label: SCENARIO_LABELS[id] }))}
        />
        <RunwayChart rows={rows} startMonth={startMonth} title={SCENARIO_LABELS[chartScenario]} />
        <Disclosure title={`Month-by-month table (${rows.length} months)`}>
          <div className="max-h-96 overflow-auto" role="region" aria-label="Month-by-month table" tabIndex={0}>
            <table className="w-full text-left text-xs">
              <caption className="sr-only">{SCENARIO_LABELS[chartScenario]} cash flow by month</caption>
              <thead className="text-foreground-secondary">
                <tr>
                  <th scope="col" className="py-2 pr-2">Month</th>
                  <th scope="col" className="px-1 py-2 text-right">Money in</th>
                  <th scope="col" className="px-1 py-2 text-right">Money out</th>
                  <th scope="col" className="py-2 pl-1 text-right">Cash left</th>
                </tr>
              </thead>
              <tbody className="tabular-nums text-foreground">
                {rows.map((row) => (
                  <tr key={row.month} className="border-t border-border">
                    <th scope="row" className="py-2 pr-2 font-medium">{monthLabel(startMonth, row.month)}</th>
                    <td className="px-1 py-2 text-right">{inr(row.confirmedIn + row.settlementIn + row.income)}</td>
                    <td className="px-1 py-2 text-right">{inr(row.exitCosts + row.expenses)}</td>
                    <td className={`py-2 pl-1 text-right ${row.closing < -0.005 ? "text-negative" : ""}`}>
                      {inr(row.closing)}
                      {row.closing < -0.005 ? <span className="block">short</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Disclosure>
      </div>

      <ShareResultPanel
        tool="resignation"
        path={ROUTES.resignationCalculator}
        card={resignationShareCard(plan, illustrative)}
      />

      <div className="space-y-2">
        <h3 className="text-base font-semibold text-foreground">Check the amounts you entered</h3>
        <ul className="flex flex-wrap gap-2">
          {[
            { href: ROUTES.finalSettlementCalculator, label: "Final settlement" },
            { href: ROUTES.leaveEncashmentCalculator, label: "Leave encashment" },
            { href: ROUTES.gratuityCalculator, label: "Gratuity" },
            { href: ROUTES.noticePeriodBuyoutCalculator, label: "Notice buyout" },
            { href: ROUTES.jobSwitchTaxCalculator, label: "Job switch tax" },
          ].map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-3 text-sm text-foreground underline-offset-2 hover:underline"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-xs text-foreground-muted">
          This is an estimate from the figures you entered, not financial, tax or legal advice. It does not say whether
          you should resign. No tax is calculated here.
        </p>
      </div>
    </section>
  );
}
