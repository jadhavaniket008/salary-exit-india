import { formatInr } from "@/lib/format-inr";
import type { ScenarioId } from "@/lib/financial/resignation/engine";

/** Whole-rupee display that never prints “-₹0”. */
export function inr(value: number): string {
  return formatInr(Math.round(value) === 0 ? 0 : value);
}

export const SCENARIO_LABELS: Record<ScenarioId, string> = {
  conservative: "Conservative",
  expected: "Expected",
  stress: "Stress",
  noJob: "No new job",
  delayed: "Delayed settlement",
  expensesUp10: "Expenses +10%",
  expensesUp20: "Expenses +20%",
  expensesDown10: "Expenses −10%",
  expensesDown20: "Expenses −20%",
};
