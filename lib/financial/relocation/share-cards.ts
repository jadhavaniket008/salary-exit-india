/**
 * Share cards for the city tool. The default card carries percentages and months
 * only: no rupee amounts and no place names.
 */

import { formatPercent, formatSignedInr, percentChange } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";
import type { ShareCard } from "@/lib/sharing/card";
import type { ComparisonMode } from "./examples";
import type { Comparison, ReverseResult } from "./simulator";

export function signedPercent(value: number | null): string {
  if (value === null) return "n/a";
  return `${value > 0.05 ? "+" : ""}${formatPercent(value, 1)}`;
}

export function recoveryText(months: number | null): string {
  if (months === null) return "Not recovered at this surplus";
  if (months === 0) return "Nothing to recover";
  return `${months} ${months === 1 ? "month" : "months"}`;
}

const HEADLINES: Record<ComparisonMode, string> = {
  cities: "Could I move and keep my savings?",
  offers: "Which offer leaves more each month?",
  "remote-office": "What would going to office cost me?",
  reverse: "What pay would keep my savings?",
};

type Options = { mode: ComparisonMode; illustrative: boolean };

function base({ mode, illustrative }: Options): Pick<ShareCard, "kicker" | "headline" | "badge" | "cta"> {
  return {
    kicker: "Salary vs city",
    headline: HEADLINES[mode],
    badge: illustrative ? "Illustrative" : "Estimate",
    cta: "Check your own numbers",
  };
}

export function comparisonShareCards(result: Comparison, options: Options): { card: ShareCard; cardWithAmounts: ShareCard } {
  const surplusChange = percentChange(result.a.monthlySurplus, result.b.monthlySurplus);
  const surplusLine =
    surplusChange !== null
      ? `Monthly surplus change: ${signedPercent(surplusChange)}`
      : result.monthlySurplusDifference >= 0
        ? "Monthly surplus: not lower"
        : "Monthly surplus: lower";
  const months = result.relocation.recoveryMonths;
  const recoveryLine =
    result.relocation.oneTimeExpense === 0
      ? "No one-time costs entered"
      : months === null
        ? "Moving costs: not recovered"
        : months === 0
          ? "Moving costs: covered up front"
          : `Moving costs recovered in ${recoveryText(months)}`;
  const common = {
    ...base(options),
    primaryValue: signedPercent(result.breakEven.hikePercent),
    primaryLabel: "pay change needed to keep the same monthly surplus",
  };
  return {
    card: {
      ...common,
      supporting: [`Pay change on offer: ${signedPercent(result.salaryChangePercent)}`, surplusLine, recoveryLine],
    },
    cardWithAmounts: {
      ...common,
      supporting: [
        `Monthly surplus change: ${formatSignedInr(result.monthlySurplusDifference)}`,
        `Cash needed to move: ${formatInr(result.relocation.initialCashRequired)}`,
        recoveryLine,
      ],
    },
  };
}

export function reverseShareCards(result: ReverseResult, options: Options): { card: ShareCard; cardWithAmounts: ShareCard } {
  const spendChange = percentChange(result.current.monthlySpend, result.destinationMonthlySpend);
  const common = {
    ...base(options),
    primaryValue: signedPercent(result.breakEven.hikePercent),
    primaryLabel: "pay change needed to keep the same monthly surplus",
  };
  const spendLine = spendChange === null ? "Based on my own cost estimates" : `Monthly spend change: ${signedPercent(spendChange)}`;
  return {
    card: { ...common, supporting: [spendLine, "Costs are my own estimates"] },
    cardWithAmounts: {
      ...common,
      supporting: [
        result.breakEven.annualCtc === null
          ? "Required CTC is beyond this tool"
          : `Estimated CTC needed: ${formatInr(result.breakEven.annualCtc)}`,
        spendLine,
      ],
    },
  };
}
