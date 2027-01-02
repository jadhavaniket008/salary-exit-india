/**
 * Counter-offer arithmetic for the salary negotiation tool. Pure.
 *
 * Every take-home figure comes from lib/financial/salary/package (CTC split →
 * monthly credit). Monthly take-home covers fixed pay only; variable pay is
 * shown in annual cash at the payout percentage the user chooses.
 */

import {
  employeePf,
  evaluatePackage,
  requiredCtcForMonthlyTakeHome,
  splitCtc,
  type PfMode,
} from "@/lib/financial/salary/package";
import { computeSalaryLiability } from "@/lib/financial/tax/liability";
import { percentChange, MAX_AMOUNT } from "@/lib/financial/money";
import type { TaxRegime } from "@/types/salary";

export type NegotiationPfMode = Exclude<PfMode, "custom">;

export type NegotiationInput = {
  currentCtc: number;
  currentVariablePercent: number;
  proposedCtc: number;
  proposedVariablePercent: number;
  /** CTC the user wants. At least one of this or the take-home target is needed. */
  desiredCtc: number | null;
  targetMonthlyTakeHome: number | null;
  joiningBonus: number;
  relocationExpenses: number;
  /** Only when the user actually has another offer. */
  competingOfferCtc: number | null;
  regime: TaxRegime;
  pfMode: NegotiationPfMode;
  basicSharePercent: number;
  professionalTax: number;
  variablePayoutPercent: number;
};

export type PackageSnapshot = {
  ctc: number;
  variablePercent: number;
  variableTarget: number;
  fixedGross: number;
  basic: number;
  employerPf: number;
  gratuity: number;
  monthlyTakeHome: number;
  variableNet: number;
  annualCash: number;
  annualTax: number;
};

export type NegotiationScenario = { label: string; snapshot: PackageSnapshot };

export type AlternativeStructure = {
  id: "ask" | "ask-all-fixed" | "offer-plus-bonus";
  label: string;
  description: string;
  ctc: number;
  joiningBonus: number;
  monthlyTakeHome: number;
  firstYearCash: number;
};

export type NegotiationResult = {
  current: PackageSnapshot;
  proposed: PackageSnapshot;
  ask: PackageSnapshot;
  askSource: "desired" | "target";
  competing: PackageSnapshot | null;
  /** CTC needed for the take-home target; null when no target or it is out of range. */
  requiredCtcForTarget: number | null;
  /** CTC, in the offered fixed/variable split, that matches today’s monthly take-home. */
  breakEvenCtc: number | null;
  monthly: { proposedVsCurrent: number; askVsCurrent: number; askVsProposed: number };
  hikePercent: { proposed: number | null; ask: number | null };
  targetMet: { proposed: boolean; ask: boolean } | null;
  fixedScenarios: NegotiationScenario[];
  alternatives: AlternativeStructure[];
  joiningBonus: {
    offeredNet: number;
    /** Gross one-time bonus that would cover the first-year gap to the ask plus relocation; null if already covered. */
    suggestedRequest: number | null;
    /** Months of extra take-home (offer vs current) needed to recover relocation not covered by the offered bonus. */
    relocationPaybackMonths: number | null;
  };
  notes: string[];
};

export type NegotiationField = keyof NegotiationInput;

export type NegotiationOutcome =
  | { ok: true; result: NegotiationResult }
  | { ok: false; errors: Partial<Record<NegotiationField, string>> };

/** Figures derived from a take-home target are rounded up to this step before being asked for. */
export const ASK_ROUNDING_STEP = 10_000;
export const BONUS_ROUNDING_STEP = 5_000;
export const MAX_VARIABLE_PERCENT = 90;

/** Round up, ignoring a rupee or two of floating-point and bisection noise. */
function roundUpTo(value: number, step: number): number {
  return Math.ceil((value - 2) / step) * step;
}

type StructureOptions = Pick<
  NegotiationInput,
  "regime" | "pfMode" | "basicSharePercent" | "professionalTax" | "variablePayoutPercent"
>;

export function packageFromCtc(ctc: number, variablePercent: number, options: StructureOptions): PackageSnapshot {
  const variableTarget = ctc * (variablePercent / 100);
  const split = splitCtc({
    annualCtc: ctc,
    variableTarget,
    basic: ctc * (options.basicSharePercent / 100),
    pfMode: options.pfMode,
  });
  const result = evaluatePackage(
    {
      fixedGross: split.fixedGross,
      variableTarget,
      basic: split.basic,
      pfMode: options.pfMode,
      regime: options.regime,
      professionalTax: options.professionalTax,
    },
    options.variablePayoutPercent
  );
  return {
    ctc,
    variablePercent,
    variableTarget,
    fixedGross: split.fixedGross,
    basic: split.basic,
    employerPf: split.employerPf,
    gratuity: split.gratuity,
    monthlyTakeHome: result.monthlyTakeHome,
    variableNet: result.variableNet,
    annualCash: result.annualCash,
    annualTax: result.annualTax,
  };
}

/** A one-time bonus after the extra tax it causes on top of this package. */
export function netOfOneTimeBonus(snapshot: PackageSnapshot, bonus: number, options: StructureOptions): number {
  if (!(bonus > 0)) return 0;
  const pf = employeePf(snapshot.basic, options.pfMode).taxYear;
  const salary = snapshot.fixedGross + snapshot.variableTarget * (options.variablePayoutPercent / 100);
  const tax = (salaryIncome: number) =>
    computeSalaryLiability({ regime: options.regime, salaryIncome, section80CAmounts: pf }).total;
  return bonus - (tax(salary + bonus) - tax(salary));
}

/** Gross one-time bonus whose after-tax value reaches `netNeeded`. Null if out of range. */
export function grossBonusForNet(
  snapshot: PackageSnapshot,
  netNeeded: number,
  options: StructureOptions
): number | null {
  if (netNeeded <= 0) return 0;
  let low = 0;
  let high = MAX_AMOUNT;
  if (netOfOneTimeBonus(snapshot, high, options) < netNeeded) return null;
  for (let i = 0; i < 70; i++) {
    const mid = (low + high) / 2;
    if (netOfOneTimeBonus(snapshot, mid, options) < netNeeded) low = mid;
    else high = mid;
  }
  return high;
}

export function validateNegotiationInput(input: NegotiationInput): Partial<Record<NegotiationField, string>> {
  const errors: Partial<Record<NegotiationField, string>> = {};
  const amount = (key: NegotiationField, value: number | null, label: string, required: boolean) => {
    if (value === null) return;
    if (!Number.isFinite(value) || value < 0) errors[key] = `${label} cannot be negative.`;
    else if (value > MAX_AMOUNT) errors[key] = `${label} is larger than this tool supports.`;
    else if (required && value === 0) errors[key] = `${label} must be more than zero.`;
  };
  const percent = (key: NegotiationField, value: number, label: string, min: number, max: number) => {
    if (!Number.isFinite(value) || value < min || value > max) {
      errors[key] = `${label} must be between ${min} and ${max}.`;
    }
  };

  amount("currentCtc", input.currentCtc, "Current CTC", true);
  amount("proposedCtc", input.proposedCtc, "Offered CTC", true);
  amount("desiredCtc", input.desiredCtc, "Desired CTC", true);
  amount("targetMonthlyTakeHome", input.targetMonthlyTakeHome, "Target monthly take-home", true);
  amount("joiningBonus", input.joiningBonus, "Joining bonus", false);
  amount("relocationExpenses", input.relocationExpenses, "Relocation expenses", false);
  amount("competingOfferCtc", input.competingOfferCtc, "Competing offer CTC", true);
  amount("professionalTax", input.professionalTax, "Professional tax", false);
  percent("currentVariablePercent", input.currentVariablePercent, "Current variable share", 0, MAX_VARIABLE_PERCENT);
  percent("proposedVariablePercent", input.proposedVariablePercent, "Offered variable share", 0, MAX_VARIABLE_PERCENT);
  percent("basicSharePercent", input.basicSharePercent, "Basic share", 10, 100);
  percent("variablePayoutPercent", input.variablePayoutPercent, "Variable payout", 0, 200);

  if (input.desiredCtc === null && input.targetMonthlyTakeHome === null) {
    errors.desiredCtc = "Enter a desired CTC or a target monthly take-home.";
  }
  return errors;
}

export function analyseNegotiation(input: NegotiationInput): NegotiationOutcome {
  const errors = validateNegotiationInput(input);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const requiredFor = (target: number) =>
    requiredCtcForMonthlyTakeHome({
      targetMonthlyTakeHome: target,
      regime: input.regime,
      pfMode: input.pfMode,
      basicShareOfCtc: input.basicSharePercent / 100,
      variableShareOfCtc: input.proposedVariablePercent / 100,
      professionalTax: input.professionalTax,
    });

  const requiredCtcForTarget =
    input.targetMonthlyTakeHome === null ? null : requiredFor(input.targetMonthlyTakeHome);

  let askCtc: number;
  let askSource: "desired" | "target";
  if (input.desiredCtc !== null) {
    askCtc = input.desiredCtc;
    askSource = "desired";
  } else if (requiredCtcForTarget !== null) {
    askCtc = roundUpTo(requiredCtcForTarget, ASK_ROUNDING_STEP);
    askSource = "target";
  } else {
    return { ok: false, errors: { targetMonthlyTakeHome: "This take-home target is above what the tool can model." } };
  }

  const current = packageFromCtc(input.currentCtc, input.currentVariablePercent, input);
  const proposed = packageFromCtc(input.proposedCtc, input.proposedVariablePercent, input);
  const ask = packageFromCtc(askCtc, input.proposedVariablePercent, input);
  // The competing offer's structure is unknown, so it is modelled in the offered split.
  const competing =
    input.competingOfferCtc === null
      ? null
      : packageFromCtc(input.competingOfferCtc, input.proposedVariablePercent, input);

  const breakEvenCtc = requiredFor(current.monthlyTakeHome);

  const offeredShare = input.proposedVariablePercent;
  const shares =
    offeredShare > 0
      ? [offeredShare, offeredShare / 2, 0]
      : [0, 10, 20];
  const fixedScenarios: NegotiationScenario[] = shares.map((share) => ({
    label:
      share === 0
        ? "All fixed"
        : `${Number(share.toFixed(1))}% variable`,
    snapshot: packageFromCtc(input.proposedCtc, share, input),
  }));

  const offeredNet = netOfOneTimeBonus(proposed, input.joiningBonus, input);
  const firstYearGap = Math.max(0, ask.annualCash - proposed.annualCash);
  const netNeeded = firstYearGap + input.relocationExpenses;
  let suggestedRequest: number | null = null;
  if (netNeeded - offeredNet > 1) {
    const gross = grossBonusForNet(proposed, netNeeded, input);
    suggestedRequest = gross === null ? null : roundUpTo(gross, BONUS_ROUNDING_STEP);
  }

  const improvement = proposed.monthlyTakeHome - current.monthlyTakeHome;
  const uncoveredRelocation = Math.max(0, input.relocationExpenses - offeredNet);
  const relocationPaybackMonths =
    uncoveredRelocation <= 1 ? 0 : improvement > 0 ? Math.ceil(uncoveredRelocation / improvement) : null;

  const alternatives: AlternativeStructure[] = [
    {
      id: "ask",
      label: "Your ask, offered split",
      description: "Total CTC raised to your ask; same fixed/variable mix as the offer.",
      ctc: ask.ctc,
      joiningBonus: input.joiningBonus,
      monthlyTakeHome: ask.monthlyTakeHome,
      firstYearCash: ask.annualCash + netOfOneTimeBonus(ask, input.joiningBonus, input),
    },
  ];
  if (offeredShare > 0) {
    const allFixed = packageFromCtc(askCtc, 0, input);
    alternatives.push({
      id: "ask-all-fixed",
      label: "Your ask, all fixed",
      description: "Same total CTC as your ask with no variable pay.",
      ctc: allFixed.ctc,
      joiningBonus: input.joiningBonus,
      monthlyTakeHome: allFixed.monthlyTakeHome,
      firstYearCash: allFixed.annualCash + netOfOneTimeBonus(allFixed, input.joiningBonus, input),
    });
  }
  if (suggestedRequest !== null) {
    alternatives.push({
      id: "offer-plus-bonus",
      label: "Offered CTC + joining bonus",
      description: "CTC stays as offered; a one-time bonus covers the first-year gap and relocation. It does not repeat in year two.",
      ctc: proposed.ctc,
      joiningBonus: suggestedRequest,
      monthlyTakeHome: proposed.monthlyTakeHome,
      firstYearCash: proposed.annualCash + netOfOneTimeBonus(proposed, suggestedRequest, input),
    });
  }

  const target = input.targetMonthlyTakeHome;
  const notes: string[] = [];
  if (askSource === "desired" && target !== null && ask.monthlyTakeHome < target) {
    notes.push("Your desired CTC does not reach your take-home target in this structure. Compare it with the required CTC.");
  }
  if (target !== null && requiredCtcForTarget === null) {
    notes.push("Your take-home target is above what the tool can model.");
  }
  if (ask.ctc <= proposed.ctc) {
    notes.push("The offer already meets or exceeds your ask. The templates focus on confirming the structure.");
  }
  if (competing) {
    notes.push("The competing offer is modelled with the same fixed/variable split as this offer. Check its actual breakup.");
  }

  return {
    ok: true,
    result: {
      current,
      proposed,
      ask,
      askSource,
      competing,
      requiredCtcForTarget,
      breakEvenCtc,
      monthly: {
        proposedVsCurrent: improvement,
        askVsCurrent: ask.monthlyTakeHome - current.monthlyTakeHome,
        askVsProposed: ask.monthlyTakeHome - proposed.monthlyTakeHome,
      },
      hikePercent: {
        proposed: percentChange(current.ctc, proposed.ctc),
        ask: percentChange(current.ctc, ask.ctc),
      },
      targetMet:
        target === null
          ? null
          : { proposed: proposed.monthlyTakeHome >= target, ask: ask.monthlyTakeHome >= target },
      fixedScenarios,
      alternatives,
      joiningBonus: { offeredNet, suggestedRequest, relocationPaybackMonths },
      notes,
    },
  };
}

/** Fictional figures used by “Load example” and the page’s worked example. */
export const NEGOTIATION_EXAMPLE_INPUT: NegotiationInput = {
  currentCtc: 1_800_000,
  currentVariablePercent: 10,
  proposedCtc: 2_200_000,
  proposedVariablePercent: 15,
  desiredCtc: 2_500_000,
  targetMonthlyTakeHome: null,
  joiningBonus: 0,
  relocationExpenses: 80_000,
  competingOfferCtc: null,
  regime: "new",
  pfMode: "statutory-ceiling",
  basicSharePercent: 40,
  professionalTax: 2_500,
  variablePayoutPercent: 100,
};
