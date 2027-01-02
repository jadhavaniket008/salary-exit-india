import { formatPercent } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";
import type { ShareCard } from "@/lib/sharing/card";
import type { WrappedResult } from "./engine";
import { MONTH_NAMES } from "./years";

export function formatSignedPercent(value: number): string {
  const text = formatPercent(value, 1);
  return value > 0 && text !== "0%" ? `+${text}` : text;
}

export function formatMonths(value: number): string {
  const text = formatPercent(value, 1).replace("%", "");
  return `${text} ${text === "1" ? "month" : "months"}`;
}

/** The one growth figure used on the share card, best comparison first. */
export function headlineGrowth(year: number, result: WrappedResult): { value: number; label: string } | null {
  if (result.grossGrowth.value !== null) {
    return { value: result.grossGrowth.value, label: `gross pay growth vs ${year - 1}` };
  }
  if (result.takeHomeGrowth.value !== null) {
    return { value: result.takeHomeGrowth.value, label: `take-home growth vs ${year - 1}` };
  }
  const change = result.withinYearGrowth;
  if (change && change.percent !== null) {
    const what = change.field === "gross" ? "monthly gross" : "monthly take-home";
    return {
      value: change.percent,
      label: `${what} change, ${MONTH_NAMES[change.fromMonth]} to ${MONTH_NAMES[change.toMonth]}`,
    };
  }
  return null;
}

/**
 * The default card carries only growth %, savings rate % and months of runway.
 * Rupee amounts appear only in `cardWithAmounts`. Null when none of the three
 * figures is available.
 */
export function buildWrappedCards(
  year: number,
  result: WrappedResult,
  illustrative: boolean,
): { card: ShareCard; cardWithAmounts?: ShareCard } | null {
  const facts: { value: string; label: string }[] = [];
  const growth = headlineGrowth(year, result);
  if (growth) facts.push({ value: formatSignedPercent(growth.value), label: growth.label });
  if (result.savings.ratePercent !== null) {
    facts.push({ value: formatPercent(result.savings.ratePercent, 1), label: "savings rate" });
  }
  if (result.runwayMonths.value !== null) {
    facts.push({ value: formatMonths(result.runwayMonths.value), label: "of financial runway" });
  }
  if (facts.length === 0) return null;

  const [primary, ...rest] = facts;
  const card: ShareCard = {
    kicker: `Salary Wrapped ${year}`,
    headline: `My ${year} in salary`,
    primaryValue: primary.value,
    primaryLabel: primary.label,
    supporting: rest.map((f) => `${f.value} ${f.label}`),
    badge: illustrative ? "Illustrative" : "Estimate",
    cta: "Make your Salary Wrapped",
  };

  const amounts: string[] = [];
  if (result.totalTakeHome !== null) {
    const partial = result.takeHomeMonths < 12 ? ` (${result.takeHomeMonths} months)` : "";
    amounts.push(`Take-home ${formatInr(result.totalTakeHome)}${partial}`);
  }
  if (result.savings.value !== null) amounts.push(`Saved ${formatInr(result.savings.value)}`);
  return {
    card,
    cardWithAmounts:
      amounts.length > 0 ? { ...card, supporting: [...amounts, ...card.supporting].slice(0, 3) } : undefined,
  };
}
