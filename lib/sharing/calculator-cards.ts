/**
 * Share cards for the calculators. By default a card carries percentages or a
 * category only — never a salary, rupee amount, employer, city or name. Builders
 * return null when there is no honest figure to show.
 */

import { formatPercent } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";
import type { ShareCard } from "@/lib/sharing/card";

export type CardPair = { card: ShareCard; cardWithAmounts?: ShareCard };

const badge = (illustrative: boolean): ShareCard["badge"] => (illustrative ? "Illustrative" : "Estimate");

/** `part` as a percentage of `whole`, or null when that is not meaningful. */
function share(part: number, whole: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return null;
  return (part / whole) * 100;
}

const percent = (value: number) => formatPercent(value, 0);
const signedPercent = (value: number) => `${Math.round(value) > 0 ? "+" : ""}${formatPercent(value, 0)}`;

/** Salary breakdown: how much of gross pay is take-home. */
export function salaryBreakdownCards(input: { inHandMonthly: number; annualGross: number }): CardPair | null {
  const kept = share(input.inHandMonthly * 12, input.annualGross);
  if (kept === null || kept < 0 || kept > 100) return null;
  const card: ShareCard = {
    kicker: "Salary breakdown",
    headline: "How much of my gross salary reaches me?",
    primaryValue: percent(kept),
    primaryLabel: "of gross pay arrives as take-home",
    supporting: ["After income tax, PF and professional tax", "Modelled estimate, not a payslip"],
    badge: "Estimate",
    cta: "Check your own take-home",
  };
  return {
    card,
    cardWithAmounts: {
      ...card,
      supporting: [`Take-home ${formatInr(input.inHandMonthly)} a month`, `Gross ${formatInr(input.annualGross)} a year`],
    },
  };
}

/** CTC → in-hand. `annualCtc` is null when the visitor started from gross salary. */
export function ctcCards(input: {
  inHandMonthly: number;
  annualGross: number;
  annualCtc: number | null;
  illustrative: boolean;
}): CardPair | null {
  const basis = input.annualCtc === null ? "gross pay" : "CTC";
  const whole = input.annualCtc ?? input.annualGross;
  const kept = share(input.inHandMonthly * 12, whole);
  if (kept === null || kept < 0 || kept > 100) return null;
  const card: ShareCard = {
    kicker: input.annualCtc === null ? "Gross to in-hand" : "CTC to in-hand",
    headline: `How much of my ${basis} do I actually take home?`,
    primaryValue: percent(kept),
    primaryLabel: `of ${basis} arrives as take-home`,
    supporting: ["After income tax, PF and professional tax", "Modelled estimate, not a payslip"],
    badge: badge(input.illustrative),
    cta: "Check your own in-hand",
  };
  return {
    card,
    cardWithAmounts: {
      ...card,
      supporting: [
        `Take-home ${formatInr(input.inHandMonthly)} a month`,
        `${basis === "CTC" ? "CTC" : "Gross"} ${formatInr(whole)} a year`,
      ],
    },
  };
}

export function taxRegimeCards(input: { lowerRegime: "old" | "new"; annualDifference: number }): CardPair {
  const same = Math.round(input.annualDifference) === 0;
  const card: ShareCard = {
    kicker: "Old vs new tax regime",
    headline: "Which tax regime costs me less?",
    primaryValue: same ? "Equal" : input.lowerRegime === "new" ? "New" : "Old",
    primaryLabel: same ? "both regimes give the same estimated tax" : "regime gives the lower estimated tax",
    supporting: ["Depends on pay and deductions", "Check again if either changes"],
    badge: "Estimate",
    cta: "Compare your own regimes",
  };
  return {
    card,
    cardWithAmounts: same
      ? undefined
      : { ...card, supporting: [`Estimated difference ${formatInr(input.annualDifference)} a year`, "Depends on pay and deductions"] },
  };
}

export function hraCards(input: { exemptionAnnual: number; hraReceivedAnnual: number }): CardPair | null {
  const exempt = share(input.exemptionAnnual, input.hraReceivedAnnual);
  if (exempt === null || exempt < 0 || exempt > 100) return null;
  const card: ShareCard = {
    kicker: "HRA exemption",
    headline: "How much of my HRA is tax exempt?",
    primaryValue: percent(exempt),
    primaryLabel: "of HRA received is exempt, on these inputs",
    supporting: ["Three-part HRA test", "Relevant under the old tax regime"],
    badge: "Estimate",
    cta: "Check your HRA exemption",
  };
  return {
    card,
    cardWithAmounts: {
      ...card,
      supporting: [`Exempt ${formatInr(input.exemptionAnnual)} a year`, "Relevant under the old tax regime"],
    },
  };
}

/** Best two offers by take-home. Offer labels (often employer names) are never used. */
export function offerCards(rows: { annualCtc: number; estimatedInHandMonthly: number; rankByInHand: number }[]): CardPair | null {
  const [best, next] = [...rows].sort((a, b) => a.rankByInHand - b.rankByInHand);
  if (!best || !next) return null;
  const takeHomeGap = share(best.estimatedInHandMonthly - next.estimatedInHandMonthly, next.estimatedInHandMonthly);
  if (takeHomeGap === null) return null;
  const ctcGap = share(best.annualCtc - next.annualCtc, next.annualCtc);
  return {
    card: {
      kicker: "Offer comparison",
      headline: "How far apart are my two best offers?",
      primaryValue: percent(takeHomeGap),
      primaryLabel: "more monthly take-home from the best offer than the next",
      supporting: [
        ...(ctcGap === null ? [] : [`CTC gap between the same two: ${signedPercent(ctcGap)}`]),
        "Employer names and amounts are not shown",
      ],
      badge: "Estimate",
      cta: "Compare your own offers",
    },
  };
}

export function reverseSalaryCards(input: { inHandMonthly: number; requiredAnnualCtc: number }): CardPair | null {
  const kept = share(input.inHandMonthly * 12, input.requiredAnnualCtc);
  if (kept === null || kept < 0 || kept > 100) return null;
  const card: ShareCard = {
    kicker: "Reverse salary calculator",
    headline: "What CTC do I need for my target take-home?",
    primaryValue: percent(kept),
    primaryLabel: "of that CTC would reach me as take-home",
    supporting: ["Worked backwards from a monthly target", "Depends on how the offer is structured"],
    badge: "Estimate",
    cta: "Find the CTC you need",
  };
  return {
    card,
    cardWithAmounts: {
      ...card,
      supporting: [`Target ${formatInr(input.inHandMonthly)} a month`, `CTC needed about ${formatInr(input.requiredAnnualCtc)} a year`],
    },
  };
}

export function realityCheckCards(input: {
  savingsRatio: number;
  inHandMonthly: number;
  monthlySavings: number;
  annualPay: number;
  payLabel: "CTC" | "Gross";
  illustrative: boolean;
}): CardPair | null {
  if (!Number.isFinite(input.savingsRatio) || !(input.inHandMonthly > 0)) return null;
  const card: ShareCard = {
    kicker: "Salary reality check",
    headline: "What is left after rent and monthly spending?",
    primaryValue: percent(input.savingsRatio * 100),
    primaryLabel: "of monthly take-home is left to save",
    supporting:
      input.monthlySavings < 0
        ? ["Spending is higher than take-home", "Rent and lifestyle budget included"]
        : ["Rent and lifestyle budget included", "Estimated take-home after tax"],
    badge: badge(input.illustrative),
    cta: "Run your reality check",
  };
  return {
    card,
    cardWithAmounts: {
      ...card,
      supporting: [
        `${input.payLabel} ${formatInr(input.annualPay)} a year`,
        `Take-home ${formatInr(input.inHandMonthly)} a month`,
        `Left to save ${formatInr(input.monthlySavings)} a month`,
      ],
    },
  };
}

/** EPF: employee contribution as a share of PF wage. */
export function epfCards(input: { employeeMonthly: number; pfWageMonthly: number }): CardPair | null {
  const rate = share(input.employeeMonthly, input.pfWageMonthly);
  if (rate === null || rate < 0 || rate > 100) return null;
  return {
    card: {
      kicker: "EPF estimate",
      headline: "What share of PF wage is my EPF contribution?",
      primaryValue: percent(rate),
      primaryLabel: "of PF wage is the employee contribution",
      supporting: ["Simplified statutory rates", "Wage and rupee amounts are not shown"],
      badge: "Estimate",
      cta: "Estimate your EPF",
    },
  };
}

/** Negotiation: the hike from the current package to the ask. */
export function negotiationCards(input: { hikePercent: number | null }): CardPair | null {
  if (input.hikePercent === null || !Number.isFinite(input.hikePercent)) return null;
  return {
    card: {
      kicker: "Salary negotiation",
      headline: "How large is the hike I am asking for?",
      primaryValue: signedPercent(input.hikePercent),
      primaryLabel: "from current CTC to the ask",
      supporting: ["Based on the figures I entered", "CTC amounts are not shown"],
      badge: "Estimate",
      cta: "Prepare your negotiation",
    },
  };
}

/** Form 130 / Form 16 check: share of compared lines that match. Amounts stay off the card. */
export function form16Cards(input: { match: number; differs: number; unchecked: number }): CardPair | null {
  const compared = input.match + input.differs;
  if (compared <= 0) return null;
  const matched = share(input.match, compared);
  if (matched === null) return null;
  return {
    card: {
      kicker: "Form 130 check",
      headline: "How many certificate lines match my own figures?",
      primaryValue: percent(matched),
      primaryLabel: "of the compared lines match",
      supporting: ["Amounts, employer and PAN are not shown", "Estimate for a conversation with payroll"],
      badge: "Estimate",
      cta: "Reconcile your certificate",
    },
  };
}

/** Job switch: how much of the year's tax two employers' TDS is on course to cover. */
export function jobSwitchCards(input: { liability: number; tdsSoFar: number; futureTds: number; illustrative: boolean }): CardPair | null {
  const covered = share(input.tdsSoFar + input.futureTds, input.liability);
  if (covered === null || covered < 0) return null;
  const card: ShareCard = {
    kicker: "Job switch tax check",
    headline: "Is enough TDS being deducted after my job switch?",
    primaryValue: percent(covered),
    primaryLabel: "of the estimated year's tax is covered by TDS",
    supporting: ["Both employers counted", "Employer names and amounts are not shown"],
    badge: badge(input.illustrative),
    cta: "Check your job switch tax",
  };
  return { card };
}

export function takeHomeChangeCards(input: {
  kicker: string;
  headline: string;
  label: string;
  before: number;
  after: number;
  supporting: string[];
  cta: string;
  illustrative: boolean;
}): CardPair | null {
  const change = share(input.after - input.before, input.before);
  if (change === null) return null;
  return {
    card: {
      kicker: input.kicker,
      headline: input.headline,
      primaryValue: signedPercent(change),
      primaryLabel: input.label,
      supporting: input.supporting,
      badge: badge(input.illustrative),
      cta: input.cta,
    },
  };
}

export function publishedBenchmarkCards(input: {
  multiple: number;
  referenceYear: string;
  sourceLabel: string;
}): CardPair | null {
  if (!Number.isFinite(input.multiple) || input.multiple < 0) return null;
  const card: ShareCard = {
    kicker: "Published earnings comparison",
    headline: "How do my monthly earnings compare with the published reference average?",
    primaryValue: `${input.multiple.toFixed(2)}×`,
    primaryLabel: "the published reference average",
    supporting: [
      `Reference year ${input.referenceYear}`,
      input.sourceLabel,
      "Personal salary values are not shown",
      "This is not a national percentile",
    ],
    badge: "Estimate",
    cta: "Compare your own earnings",
  };
  return { card };
}

export function runwayCards(input: { months: number }): CardPair | null {
  if (!Number.isFinite(input.months) || input.months < 0) return null;
  return {
    card: {
      kicker: "Salary reality check",
      headline: "How many months could my liquid savings cover?",
      primaryValue: `${input.months.toFixed(1)} months`,
      primaryLabel: "estimated financial runway",
      supporting: ["Based on the expenses I entered", "Savings and salary amounts are not shown"],
      badge: "Estimate",
      cta: "Run your reality check",
    },
  };
}

export function hikeDisposableCards(input: { salaryChangePercent: number; disposableChangePercent: number }): CardPair | null {
  if (![input.salaryChangePercent, input.disposableChangePercent].every(Number.isFinite)) return null;
  return {
    card: {
      kicker: "Salary reality check",
      headline: "Did disposable income move with the salary change?",
      primaryValue: signedPercent(input.disposableChangePercent),
      primaryLabel: "change in estimated disposable income",
      supporting: [
        `Salary change ${signedPercent(input.salaryChangePercent)}`,
        "Rupee amounts are not shown",
      ],
      badge: "Estimate",
      cta: "Run your reality check",
    },
  };
}

export function affordabilityCards(input: { expenseShare: number | null; illustrative: boolean }): CardPair | null {
  if (input.expenseShare === null || !Number.isFinite(input.expenseShare)) return null;
  return {
    card: {
      kicker: "Affordability check",
      headline: "How much of my take-home do expenses use?",
      primaryValue: percent(input.expenseShare),
      primaryLabel: "of monthly take-home goes on the listed expenses",
      supporting: ["Based on my own expense list", "Amounts are not shown"],
      badge: badge(input.illustrative),
      cta: "Check your affordability",
    },
  };
}
