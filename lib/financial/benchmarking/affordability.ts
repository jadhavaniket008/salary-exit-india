/** Does modelled monthly take-home from an offer cover the user’s own expenses? */

import { evaluatePackage, splitCtc, type CtcSplit } from "@/lib/financial/salary/package";
import type { TaxRegime } from "@/types/salary";

export type AffordabilityInput = {
  annualCtc: number;
  /** Annual target variable pay inside the CTC. Not counted in monthly take-home. */
  variableTarget?: number;
  /** Annual Basic, when known; otherwise the shared 40%-of-CTC assumption applies. */
  basic?: number;
  regime: TaxRegime;
  monthlyExpenses: number;
};

export type Affordability = {
  status: "surplus" | "break-even" | "shortfall";
  monthlyTakeHome: number;
  monthlySurplus: number;
  /** Expenses as a percentage of take-home; null when take-home is zero. */
  expenseShare: number | null;
  /** Variable pay after tax at 100% payout, per year. */
  variableNetAtTarget: number;
  split: CtcSplit;
  monthlyPf: number;
  monthlyTax: number;
  monthlyProfessionalTax: number;
};

export type AffordabilityResult = { ok: true; result: Affordability } | { ok: false; error: string };

export function checkAffordability(input: AffordabilityInput): AffordabilityResult {
  const variableTarget = input.variableTarget ?? 0;
  const { annualCtc, monthlyExpenses, basic } = input;
  if (!Number.isFinite(annualCtc) || annualCtc <= 0) return { ok: false, error: "Enter an annual CTC above zero." };
  if (![monthlyExpenses, variableTarget, basic ?? 0].every((n) => Number.isFinite(n) && n >= 0)) {
    return { ok: false, error: "Amounts cannot be negative." };
  }
  if (variableTarget >= annualCtc) return { ok: false, error: "Variable pay must be lower than the total CTC." };
  if ((basic ?? 0) > annualCtc - variableTarget) {
    return { ok: false, error: "Basic pay cannot be more than the fixed part of CTC." };
  }

  const split = splitCtc({ annualCtc, variableTarget, basic });
  const pkg = evaluatePackage(
    {
      fixedGross: split.fixedGross,
      variableTarget,
      basic: split.basic,
      pfMode: "statutory-ceiling",
      regime: input.regime,
    },
    100
  );
  const surplus = pkg.monthlyTakeHome - monthlyExpenses;
  return {
    ok: true,
    result: {
      status: Math.abs(surplus) < 1 ? "break-even" : surplus > 0 ? "surplus" : "shortfall",
      monthlyTakeHome: pkg.monthlyTakeHome,
      monthlySurplus: surplus,
      expenseShare: pkg.monthlyTakeHome > 0 ? (monthlyExpenses / pkg.monthlyTakeHome) * 100 : null,
      variableNetAtTarget: pkg.variableNet,
      split,
      monthlyPf: pkg.monthlyPf,
      monthlyTax: pkg.monthlyTax,
      monthlyProfessionalTax: pkg.monthlyProfessionalTax,
    },
  };
}
