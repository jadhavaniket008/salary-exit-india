/**
 * Share cards. The default card carries a percentage only: no rupee amounts,
 * pay level, city or employer type.
 */

import { formatInr } from "@/lib/format-inr";
import { formatPercent } from "@/lib/financial/money";
import type { ShareCard } from "@/lib/sharing/card";
import type { GovSalaryResult } from "./salary";

export function governmentShareCard(result: GovSalaryResult): ShareCard {
  const share = result.gross > 0 ? (result.takeHome / result.gross) * 100 : null;
  return {
    kicker: "Salary estimate",
    headline: "How much of my gross pay reaches the bank",
    primaryValue: formatPercent(share, 0),
    primaryLabel: "of monthly gross, after tax and deductions",
    supporting: ["Allowances and payroll deductions included", "Unofficial estimate, not a government website"],
    badge: "Estimate",
    cta: "Check your own take-home",
  };
}

/** Used only after the user ticks “Include rupee amounts”. */
export function governmentShareCardWithAmounts(result: GovSalaryResult): ShareCard {
  return {
    kicker: "Salary estimate",
    headline: "My estimated monthly take-home",
    primaryValue: formatInr(result.takeHome),
    primaryLabel: "per month, after tax and deductions",
    supporting: [`Gross: ${formatInr(result.gross)} a month`, `Deductions: ${formatInr(result.totalDeductions)} a month`],
    badge: "Estimate",
    cta: "Check your own take-home",
  };
}
