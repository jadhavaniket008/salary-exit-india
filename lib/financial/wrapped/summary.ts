/** Display rows shared by the “year in numbers” card, the printed summary and the worked example. Pure. */

import { formatPercent } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";
import type { Metric, WrappedInput, WrappedResult } from "./engine";
import { formatMonths, formatSignedPercent } from "./share";
import { MONTH_NAMES } from "./years";

export const NOT_ENTERED = "Not entered";

export function money(value: number | null): string {
  return value === null ? NOT_ENTERED : formatInr(value);
}

export function metricText(metric: Metric, format: (value: number) => string): string {
  return metric.value === null ? `Not available. ${metric.reason ?? ""}`.trim() : format(metric.value);
}

export function coverageNote(months: number): string {
  return months > 0 && months < 12 ? `Covers ${months} of 12 months` : "";
}

export type SummaryRow = { label: string; value: string; note?: string };

export function summaryRows(year: number, input: WrappedInput, result: WrappedResult): SummaryRow[] {
  const { totals, savings } = result;
  const inr = (v: number) => formatInr(v);
  const rows: SummaryRow[] = [
    { label: "Total earnings (gross + bonus)", value: money(result.totalEarnings), note: coverageNote(result.grossMonths) },
    { label: "Total take-home (with bonus)", value: money(result.totalTakeHome), note: coverageNote(result.takeHomeMonths) },
    { label: "Average monthly take-home", value: money(result.averageMonthlyTakeHome) },
    { label: "Bonus before tax", value: money(totals.bonusGross.value) },
    { label: "Bonus credited", value: money(totals.bonusNet.value) },
    { label: "Income tax deducted (TDS)", value: money(totals.tds.value), note: coverageNote(totals.tds.months) },
    { label: "Employee PF", value: money(totals.employeePf.value), note: coverageNote(totals.employeePf.months) },
    { label: "Employer PF", value: money(totals.employerPf.value), note: coverageNote(totals.employerPf.months) },
    { label: "Professional tax", value: money(totals.professionalTax.value), note: coverageNote(totals.professionalTax.months) },
    { label: `Gross pay growth vs ${year - 1}`, value: metricText(result.grossGrowth, formatSignedPercent) },
    { label: `Take-home growth vs ${year - 1}`, value: metricText(result.takeHomeGrowth, formatSignedPercent) },
    {
      label: savings.source === "derived" ? "Savings (derived)" : "Savings",
      value: savings.value === null ? `Not available. ${savings.reason ?? ""}`.trim() : formatInr(savings.value),
      note: savings.value === null ? "" : coverageNote(savings.months),
    },
    {
      label: "Savings rate",
      value:
        savings.ratePercent === null
          ? `Not available. ${savings.reason ?? ""}`.trim()
          : formatPercent(savings.ratePercent, 1),
    },
    { label: "Paid hours in the year", value: result.paidHours === null ? NOT_ENTERED : result.paidHours.toLocaleString("en-IN") },
    { label: "Effective take-home per paid hour", value: metricText(result.hourly, inr) },
    { label: "Average monthly expenses", value: money(input.monthlyExpenses) },
    { label: "Liquid savings", value: money(input.liquidSavings) },
    { label: "Financial runway", value: metricText(result.runwayMonths, formatMonths) },
  ];
  if (result.highestMonth && result.lowestMonth) {
    rows.push(
      { label: "Highest month in the bank", value: `${MONTH_NAMES[result.highestMonth.month]}: ${formatInr(result.highestMonth.amount)}` },
      { label: "Lowest month in the bank", value: `${MONTH_NAMES[result.lowestMonth.month]}: ${formatInr(result.lowestMonth.amount)}` },
    );
  }
  return rows;
}
