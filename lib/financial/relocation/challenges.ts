/**
 * Predefined, fictional salary challenges. Scenario data is an allowlist: only
 * these ids can be opened from a link. All costs are made up.
 */

import { formatPercent } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";
import type { ShareCard } from "@/lib/sharing/card";
import { evaluateSide, joiningBonusTax, type SideInput } from "./simulator";

export type ChallengeChoice = "a" | "b";

export type ChallengeOption = {
  label: string;
  annualCtc: number;
  /** Part of the CTC. */
  variableTarget: number;
  payoutPercent: number;
  joiningBonus: number;
  monthlyRent: number;
  monthlyOtherCosts: number;
  officeDaysPerWeek: number;
  commuteCostPerOfficeDay: number;
};

export type ChallengeScenario = {
  id: string;
  title: string;
  story: string;
  /** Short card headline with no places or amounts. */
  shareHeadline: string;
  compareWith: "city" | "hike";
  a: ChallengeOption;
  b: ChallengeOption;
};

const option = (values: Partial<ChallengeOption> & Pick<ChallengeOption, "label" | "annualCtc" | "monthlyRent" | "monthlyOtherCosts">): ChallengeOption => ({
  variableTarget: 0,
  payoutPercent: 100,
  joiningBonus: 0,
  officeDaysPerWeek: 0,
  commuteCostPerOfficeDay: 0,
  ...values,
});

export const CHALLENGE_SCENARIOS: readonly ChallengeScenario[] = [
  {
    id: "15l-pune-vs-18l-blr",
    title: "₹15 LPA in Pune or ₹18 LPA in Bengaluru?",
    story: "Both jobs are hybrid with three office days a week. The Bengaluru offer is bigger, and so is the rent.",
    shareHeadline: "Bigger package or cheaper city?",
    compareWith: "city",
    a: option({
      label: "₹15 LPA in Pune",
      annualCtc: 1_500_000,
      monthlyRent: 22_000,
      monthlyOtherCosts: 25_000,
      officeDaysPerWeek: 3,
      commuteCostPerOfficeDay: 200,
    }),
    b: option({
      label: "₹18 LPA in Bengaluru",
      annualCtc: 1_800_000,
      monthlyRent: 40_000,
      monthlyOtherCosts: 28_000,
      officeDaysPerWeek: 3,
      commuteCostPerOfficeDay: 300,
    }),
  },
  {
    id: "20l-remote-vs-25l-office",
    title: "₹20 LPA remote or ₹25 LPA in office?",
    story: "The remote job lets you stay in your home town. The office job needs five days a week in a bigger city.",
    shareHeadline: "Remote job or bigger office package?",
    compareWith: "city",
    a: option({ label: "₹20 LPA remote", annualCtc: 2_000_000, monthlyRent: 18_000, monthlyOtherCosts: 30_000 }),
    b: option({
      label: "₹25 LPA in office",
      annualCtc: 2_500_000,
      monthlyRent: 38_000,
      monthlyOtherCosts: 34_000,
      officeDaysPerWeek: 5,
      commuteCostPerOfficeDay: 400,
    }),
  },
  {
    id: "variable-30-vs-fixed-20",
    title: "30% hike with variable, or 20% all fixed?",
    story: "You earn ₹15 LPA, all fixed. One offer is 30% higher, with ₹4 lakh of it variable and a team that usually pays out half. The other is 20% higher and fully fixed. Costs are the same either way.",
    shareHeadline: "Bigger hike or safer hike?",
    compareWith: "hike",
    a: option({
      label: "30% hike (₹19.5 LPA, ₹4 lakh variable)",
      annualCtc: 1_950_000,
      variableTarget: 400_000,
      payoutPercent: 50,
      monthlyRent: 25_000,
      monthlyOtherCosts: 30_000,
    }),
    b: option({ label: "20% hike (₹18 LPA, all fixed)", annualCtc: 1_800_000, monthlyRent: 25_000, monthlyOtherCosts: 30_000 }),
  },
  {
    id: "joining-bonus-vs-fixed",
    title: "Joining bonus or higher salary?",
    story: "One offer is ₹18 LPA with a ₹2 lakh joining bonus. The other is ₹20 LPA with no bonus. Costs are the same either way.",
    shareHeadline: "Joining bonus or higher salary?",
    compareWith: "hike",
    a: option({
      label: "₹18 LPA + ₹2 lakh joining bonus",
      annualCtc: 1_800_000,
      joiningBonus: 200_000,
      monthlyRent: 25_000,
      monthlyOtherCosts: 30_000,
    }),
    b: option({ label: "₹20 LPA, no bonus", annualCtc: 2_000_000, monthlyRent: 25_000, monthlyOtherCosts: 30_000 }),
  },
];

export function getChallenge(id: string): ChallengeScenario | null {
  return CHALLENGE_SCENARIOS.find((s) => s.id === id) ?? null;
}

export type ChallengeEdits = Partial<Record<ChallengeChoice, { monthlyRent?: number; payoutPercent?: number }>>;

export function applyEdits(scenario: ChallengeScenario, edits: ChallengeEdits): ChallengeScenario {
  return {
    ...scenario,
    a: { ...scenario.a, ...edits.a },
    b: { ...scenario.b, ...edits.b },
  };
}

export type OptionResult = {
  monthlyTakeHome: number;
  monthlyCosts: number;
  monthlySurplus: number;
  variableNet: number;
  bonusNet: number;
  /** Year-one money left after tax and costs, including variable and bonus. */
  yearOne: number;
  /** A later year with the same pay and no joining bonus. */
  laterYear: number;
};

function toSide(o: ChallengeOption): SideInput {
  return {
    pay: {
      basis: "ctc",
      annualAmount: o.annualCtc,
      variableTarget: o.variableTarget,
      payoutPercent: o.payoutPercent,
      regime: "new",
    },
    expenses: { rent: o.monthlyRent, other: o.monthlyOtherCosts },
    officeDaysPerWeek: o.officeDaysPerWeek,
    commuteCostPerOfficeDay: o.commuteCostPerOfficeDay,
  };
}

export function evaluateOption(o: ChallengeOption): OptionResult {
  const side = toSide(o);
  const result = evaluateSide(side);
  const bonusNet = o.joiningBonus - joiningBonusTax(side.pay, o.joiningBonus);
  return {
    monthlyTakeHome: result.monthlyTakeHome,
    monthlyCosts: result.monthlySpend,
    monthlySurplus: result.monthlySurplus,
    variableNet: result.annualVariableNet,
    bonusNet,
    yearOne: result.annualSurplus + bonusNet,
    laterYear: result.annualSurplus,
  };
}

export type Winner = ChallengeChoice | "tie";

export type ChallengeResult = {
  a: OptionResult;
  b: OptionResult;
  winner: Winner;
  /** Absolute year-one gap. */
  difference: number;
};

function winnerOf(a: number, b: number): Winner {
  if (Math.abs(a - b) < 1) return "tie";
  return a > b ? "a" : "b";
}

export function evaluateChallenge(scenario: ChallengeScenario): ChallengeResult {
  const a = evaluateOption(scenario.a);
  const b = evaluateOption(scenario.b);
  return { a, b, winner: winnerOf(a.yearOne, b.yearOne), difference: Math.abs(a.yearOne - b.yearOne) };
}

const name = (choice: ChallengeChoice) => `Option ${choice.toUpperCase()}`;

export function explainChallenge(scenario: ChallengeScenario): string[] {
  const { a, b, winner, difference } = evaluateChallenge(scenario);
  const lines: string[] = [];
  for (const [choice, result] of [["a", a], ["b", b]] as const) {
    const extras = [
      scenario[choice].variableTarget > 0 ? `${formatInr(result.variableNet)} variable after tax` : "",
      result.bonusNet > 0 ? `${formatInr(result.bonusNet)} joining bonus after tax` : "",
    ].filter(Boolean);
    lines.push(
      `${name(choice)}: ${formatInr(result.monthlyTakeHome)} monthly take-home minus ${formatInr(result.monthlyCosts)} costs leaves ${formatInr(result.monthlySurplus)} a month${extras.length ? `, plus ${extras.join(" and ")}` : ""}. Year one: ${formatInr(result.yearOne)}.`
    );
  }
  lines.push(
    winner === "tie"
      ? "Both options leave the same amount in year one."
      : `${name(winner)} leaves about ${formatInr(difference)} more in year one.`
  );

  if (scenario.a.joiningBonus > 0 || scenario.b.joiningBonus > 0) {
    const later = winnerOf(a.laterYear, b.laterYear);
    lines.push(
      later === "tie"
        ? "Without the bonus, later years are equal."
        : `The bonus is paid once. In a later year at the same pay, ${name(later)} leaves about ${formatInr(Math.abs(a.laterYear - b.laterYear))} more. Joining bonuses can also be clawed back if you leave early.`
    );
  }

  for (const choice of ["a", "b"] as const) {
    if (scenario[choice].variableTarget <= 0) continue;
    const at = (payoutPercent: number) => evaluateChallenge(applyEdits(scenario, { [choice]: { payoutPercent } }));
    const describe = (r: ChallengeResult) =>
      r.winner === "tie" ? "the two are level" : `${name(r.winner)} is ahead by ${formatInr(r.difference)}`;
    lines.push(
      `${name(choice)} depends on variable pay, counted here at ${formatPercent(scenario[choice].payoutPercent, 0)}. At 0% ${describe(at(0))}; at 100% ${describe(at(100))}.`
    );
  }
  return lines;
}

export const CHALLENGE_ASSUMPTIONS: readonly string[] = [
  "All pay and costs are fictional and chosen for the puzzle. They are not city averages.",
  "Tax Year 2026–27 new regime; salary is the only income.",
  "Basic is 40% of CTC. Employer PF and gratuity accrual sit inside CTC; employee PF is 12% on Basic capped at ₹25,000 a month.",
  "Professional tax is a ₹2,500 a year placeholder.",
  "Monthly take-home spreads tax on fixed pay evenly; variable and bonus are shown net of the extra tax they cause.",
  "Commute cost is per office day, multiplied by days a week × 52 ÷ 12.",
  "Moving costs, raises and investment returns are not included.",
];

/** Card for sending the puzzle to a friend. It never reveals the answer. */
export function challengeShareCard(scenario: ChallengeScenario): ShareCard {
  return {
    kicker: "Salary challenge",
    headline: scenario.shareHeadline,
    primaryValue: "A or B?",
    primaryLabel: "Which fictional offer leaves more in year one?",
    supporting: ["Pick before you peek at the answer"],
    badge: "Illustrative",
    cta: "Take the challenge",
  };
}
