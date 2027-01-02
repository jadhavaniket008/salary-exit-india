import { describe, expect, it } from "vitest";
import {
  analyseNegotiation,
  NEGOTIATION_EXAMPLE_INPUT,
  type NegotiationInput,
  type NegotiationResult,
} from "@/lib/financial/negotiation/analysis";
import { buildNegotiationTemplates, type TemplateContext } from "@/lib/financial/negotiation/templates";

/*
 * Hand-computed base case. New regime, no PF, Basic 40%, professional tax 2,400.
 *
 * CTC 26,00,000: Basic 10,40,000; gratuity 10,40,000×15/26/12 = 50,000;
 *   fixed 25,50,000; taxable 24,75,000.
 *   Slabs 20,000+40,000+60,000+80,000+1,00,000+22,500 = 3,22,500; cess 12,900; tax 3,35,400.
 *   Monthly (25,50,000 − 2,400 − 3,35,400)/12 = 1,84,350.
 * CTC 20,80,000: Basic 8,32,000; gratuity 40,000; fixed 20,40,000; taxable 19,65,000.
 *   Slabs 20,000+40,000+60,000+73,000 = 1,93,000; cess 7,720; tax 2,00,720.
 *   Monthly (20,40,000 − 2,400 − 2,00,720)/12 = 1,53,073.33…
 */
const base: NegotiationInput = {
  currentCtc: 2_080_000,
  currentVariablePercent: 0,
  proposedCtc: 2_600_000,
  proposedVariablePercent: 0,
  desiredCtc: 2_600_000,
  targetMonthlyTakeHome: null,
  joiningBonus: 0,
  relocationExpenses: 0,
  competingOfferCtc: null,
  regime: "new",
  pfMode: "none",
  basicSharePercent: 40,
  professionalTax: 2_400,
  variablePayoutPercent: 100,
};

function run(overrides: Partial<NegotiationInput> = {}): NegotiationResult {
  const outcome = analyseNegotiation({ ...base, ...overrides });
  if (!outcome.ok) throw new Error(JSON.stringify(outcome.errors));
  return outcome.result;
}

function errorsFor(overrides: Partial<NegotiationInput>) {
  const outcome = analyseNegotiation({ ...base, ...overrides });
  if (outcome.ok) throw new Error("Expected errors");
  return outcome.errors;
}

describe("negotiation analysis", () => {
  it("matches the hand-computed packages and monthly improvement", () => {
    const result = run();
    expect(result.current.monthlyTakeHome).toBeCloseTo(153_073.333, 2);
    expect(result.proposed.fixedGross).toBeCloseTo(2_550_000, 6);
    expect(result.proposed.monthlyTakeHome).toBeCloseTo(184_350, 6);
    expect(result.monthly.proposedVsCurrent).toBeCloseTo(31_276.667, 2);
    expect(result.monthly.askVsProposed).toBeCloseTo(0, 6);
    expect(result.hikePercent.proposed).toBeCloseTo(25, 6);
  });

  it("derives the ask from a take-home target and rounds up to ₹10,000", () => {
    const result = run({ desiredCtc: null, targetMonthlyTakeHome: 184_350 });
    expect(result.askSource).toBe("target");
    expect(Math.abs((result.requiredCtcForTarget ?? 0) - 2_600_000)).toBeLessThanOrEqual(1);
    expect(result.ask.ctc).toBe(2_600_000);
    // One rupee more a month needs the next step up.
    expect(run({ desiredCtc: null, targetMonthlyTakeHome: 184_351 }).ask.ctc).toBe(2_610_000);
  });

  it("break-even CTC matches today’s take-home", () => {
    expect(Math.abs((run().breakEvenCtc ?? 0) - 2_080_000)).toBeLessThanOrEqual(1);
  });

  it("warns when the desired CTC misses the take-home target", () => {
    const result = run({ desiredCtc: 2_500_000, targetMonthlyTakeHome: 184_350 });
    expect(result.ask.ctc).toBe(2_500_000);
    expect(result.targetMet).toEqual({ proposed: true, ask: false });
    expect(result.notes.join(" ")).toContain("does not reach your take-home target");
  });

  it("shows the same CTC with a higher fixed share", () => {
    // 20% variable: fixed 20,30,000; taxable 19,55,000; tax 1,91,000×1.04 = 1,98,640.
    // Monthly (20,30,000 − 2,400 − 1,98,640)/12 = 1,52,413.33…
    const result = run({ proposedVariablePercent: 20 });
    expect(result.fixedScenarios.map((s) => s.label)).toEqual(["20% variable", "10% variable", "All fixed"]);
    expect(result.fixedScenarios[0].snapshot.monthlyTakeHome).toBeCloseTo(152_413.333, 2);
    expect(result.fixedScenarios[2].snapshot.monthlyTakeHome).toBeCloseTo(184_350, 6);
    // At 100% payout the annual cash is the same either way: 22,12,200.
    expect(result.fixedScenarios[0].snapshot.annualCash).toBeCloseTo(2_212_200, 4);
    expect(result.alternatives.map((a) => a.id)).toContain("ask-all-fixed");
  });

  it("variable payout changes annual cash, not monthly take-home", () => {
    const full = run({ proposedVariablePercent: 20 });
    const none = run({ proposedVariablePercent: 20, variablePayoutPercent: 0 });
    expect(none.proposed.monthlyTakeHome).toBeCloseTo(full.proposed.monthlyTakeHome, 6);
    expect(none.proposed.annualCash).toBeCloseTo(1_828_960, 4);
  });

  it("sizes a joining bonus after its extra tax", () => {
    // At 24.75L taxable the marginal rate is 31.2%, so ₹1,00,000 gross nets ₹68,800.
    const result = run({ relocationExpenses: 68_800 });
    expect(result.joiningBonus.suggestedRequest).toBe(100_000);
    // 68,800 / 31,276.67 = 2.2 → 3 months.
    expect(result.joiningBonus.relocationPaybackMonths).toBe(3);
    expect(result.alternatives.map((a) => a.id)).toContain("offer-plus-bonus");
  });

  it("asks for no extra bonus when the offered one already covers relocation", () => {
    const result = run({ relocationExpenses: 68_800, joiningBonus: 100_000 });
    expect(result.joiningBonus.offeredNet).toBeCloseTo(68_800, 4);
    expect(result.joiningBonus.suggestedRequest).toBeNull();
    expect(result.joiningBonus.relocationPaybackMonths).toBe(0);
  });

  it("reports no payback when the offer pays less than today", () => {
    const result = run({ proposedCtc: 2_000_000, relocationExpenses: 50_000 });
    expect(result.joiningBonus.relocationPaybackMonths).toBeNull();
  });

  it("includes a competing offer only when entered", () => {
    expect(run().competing).toBeNull();
    expect(run({ competingOfferCtc: 2_080_000 }).competing?.monthlyTakeHome).toBeCloseTo(153_073.333, 2);
  });

  it("rejects negative, zero, missing and out-of-range inputs", () => {
    expect(errorsFor({ currentCtc: -1 }).currentCtc).toBeDefined();
    expect(errorsFor({ proposedCtc: 0 }).proposedCtc).toBeDefined();
    expect(errorsFor({ relocationExpenses: -5 }).relocationExpenses).toBeDefined();
    expect(errorsFor({ proposedVariablePercent: 91 }).proposedVariablePercent).toBeDefined();
    expect(errorsFor({ basicSharePercent: 5 }).basicSharePercent).toBeDefined();
    expect(errorsFor({ desiredCtc: null }).desiredCtc).toBeDefined();
    expect(errorsFor({ currentCtc: 20_000_000_000 }).currentCtc).toBeDefined();
    expect(errorsFor({ desiredCtc: null, targetMonthlyTakeHome: 9_000_000_000 }).targetMonthlyTakeHome).toBeDefined();
  });

  it("handles very high values and the old regime", () => {
    const high = run({ currentCtc: 500_000_000, proposedCtc: 800_000_000, desiredCtc: 900_000_000 });
    expect(Number.isFinite(high.ask.monthlyTakeHome)).toBe(true);
    expect(high.ask.monthlyTakeHome).toBeGreaterThan(high.proposed.monthlyTakeHome);
    expect(run({ regime: "old" }).proposed.monthlyTakeHome).toBeLessThan(run().proposed.monthlyTakeHome);
  });

  it("analyses the fictional page example", () => {
    expect(analyseNegotiation(NEGOTIATION_EXAMPLE_INPUT).ok).toBe(true);
  });
});

describe("negotiation templates", () => {
  const context: TemplateContext = {
    currentCtc: 1_800_000,
    proposedCtc: 2_200_000,
    askCtc: 2_500_000,
    proposedVariablePercent: 15,
    offeredJoiningBonus: 0,
    suggestedBonusRequest: 150_000,
    relocationExpenses: 80_000,
    noticeDays: 60,
    competingOfferCtc: 2_350_000,
    mentionCompetingOffer: false,
    mentionCurrentCtc: false,
  };
  const everything = (overrides: Partial<TemplateContext> = {}) =>
    JSON.stringify(buildNegotiationTemplates({ ...context, ...overrides }));

  it("states the ask and the notice period", () => {
    const { negotiationEmail } = buildNegotiationTemplates(context);
    expect(negotiationEmail).toContain("total CTC of ₹25,00,000");
    expect(negotiationEmail).toContain("no more than 15% of CTC");
    expect(negotiationEmail).toContain("notice period is 60 days");
  });

  it("never mentions a competing offer unless entered and ticked", () => {
    expect(everything()).not.toContain("23,50,000");
    expect(everything()).not.toContain("another offer");
    expect(everything({ competingOfferCtc: null, mentionCompetingOffer: true })).not.toContain("another offer");
    const ticked = buildNegotiationTemplates({ ...context, mentionCompetingOffer: true });
    expect(ticked.negotiationEmail).toContain("another offer with a CTC of ₹23,50,000");
  });

  it("discloses current CTC only when chosen", () => {
    expect(everything()).not.toContain("18,00,000");
    expect(everything({ mentionCurrentCtc: true })).toContain("my current CTC is ₹18,00,000");
  });

  it("makes no market benchmark claims", () => {
    expect(everything({ mentionCompetingOffer: true }).toLowerCase()).not.toMatch(/market|benchmark|percentile|industry average/);
  });

  it("does not ask for more when the offer already meets the ask", () => {
    const templates = buildNegotiationTemplates({ ...context, askCtc: 2_200_000, suggestedBonusRequest: null });
    expect(templates.negotiationEmail).toContain("salary structure confirmation");
    expect(templates.negotiationEmail).not.toContain("I would like to request");
    expect(templates.joiningBonusRequest).toContain("Is a one-time joining bonus available");
  });

  it("omits notice and relocation lines when not entered", () => {
    const { negotiationEmail } = buildNegotiationTemplates({ ...context, noticeDays: null, relocationExpenses: 0 });
    expect(negotiationEmail).not.toContain("notice period");
    expect(negotiationEmail).not.toContain("relocation");
  });
});
