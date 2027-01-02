import { describe, expect, it } from "vitest";
import { CITY_EXAMPLES } from "@/lib/financial/relocation/examples";
import { EMPTY_COSTS, EMPTY_EXPENSES, EMPTY_SIDE, parseCosts, parseDestination, parseSide } from "@/lib/financial/relocation/form";
import { comparisonShareCards, reverseShareCards } from "@/lib/financial/relocation/share-cards";
import {
  commuteMonthly,
  compareRelocation,
  evaluateSide,
  NO_ONE_TIME_COSTS,
  recoveryMonths,
  requiredPayElsewhere,
  type OneTimeCosts,
  type PayInput,
  type SideInput,
} from "@/lib/financial/relocation/simulator";

/*
 * Hand-computed base case (Tax Year 2026-27, new regime, professional tax ₹2,400).
 *
 * A: fixed gross 12,75,000. Basic 40% = 5,10,000 → PF capped at 3,000/month.
 *    Taxable 12,75,000 − 75,000 = 12,00,000 → full rebate, tax 0.
 *    Take-home = 1,06,250 − 3,000 − 200 = 1,03,050.
 *    Costs 30,000 + 10,000 + 3,000 + 2,000 = 45,000 → surplus 58,050 (6,96,600 a year).
 * B: fixed gross 17,75,000. Taxable 17,00,000 → 20,000 + 40,000 + 60,000 + 20,000
 *    = 1,40,000, cess 5,600 → 1,45,600.
 *    Take-home = 1,47,916.67 − 3,000 − 200 − 12,133.33 = 1,32,583.33.
 *    Costs 45,000 + 12,000 + 4,000 + 3,000 = 64,000, commute 300 × 3 × 52 / 12 = 3,900
 *    → 67,900; surplus 64,683.33 (7,76,200 a year).
 */
const pay = (annualAmount: number, extra: Partial<PayInput> = {}): PayInput => ({
  basis: "fixedGross",
  annualAmount,
  variableTarget: 0,
  payoutPercent: 100,
  regime: "new",
  professionalTax: 2400,
  ...extra,
});

const sideA: SideInput = {
  pay: pay(1_275_000),
  expenses: { rent: 30_000, groceries: 10_000, utilities: 3_000, transport: 2_000 },
  officeDaysPerWeek: 0,
  commuteCostPerOfficeDay: 500,
};
const sideB: SideInput = {
  pay: pay(1_775_000),
  expenses: { rent: 45_000, groceries: 12_000, utilities: 4_000, transport: 3_000 },
  officeDaysPerWeek: 3,
  commuteCostPerOfficeDay: 300,
};
// One-time costs 1,20,000; reimbursement 50,000 → net 70,000. Deposit 2,00,000.
const costs: OneTimeCosts = {
  brokerage: 45_000,
  moving: 30_000,
  temporaryAccommodation: 20_000,
  setup: 25_000,
  refundableDeposit: 200_000,
  joiningBonus: 0,
  employerReimbursement: 50_000,
};

const run = (a = sideA, b = sideB, c = costs) => compareRelocation({ a, b, costs: c });

describe("commute and recovery helpers", () => {
  it("is cost per office day × days × 52 / 12, zero when remote, capped at 7 days", () => {
    expect(commuteMonthly(3, 300)).toBeCloseTo(3_900, 8);
    expect(commuteMonthly(0, 300)).toBe(0);
    expect(commuteMonthly(12, 120)).toBeCloseTo(3_640, 8); // 120 × 7 × 52 / 12
  });

  it("returns 0, a rounded-up month count, or null", () => {
    expect(recoveryMonths(0, 1000)).toBe(0);
    expect(recoveryMonths(-5, -1000)).toBe(0);
    expect(recoveryMonths(10_000, 1000)).toBe(10);
    expect(recoveryMonths(10_001, 1000)).toBe(11);
    expect(recoveryMonths(10_000, 0)).toBeNull();
    expect(recoveryMonths(10_000, -1)).toBeNull();
  });
});

describe("compareRelocation golden case", () => {
  const result = run();

  it("computes take-home, spend and surplus", () => {
    expect(result.a.monthlyTakeHome).toBeCloseTo(103_050, 2);
    expect(result.a.monthlyCommute).toBe(0);
    expect(result.a.monthlySurplus).toBeCloseTo(58_050, 2);
    expect(result.b.monthlyTakeHome).toBeCloseTo(132_583.33, 2);
    expect(result.b.monthlySpend).toBeCloseTo(67_900, 2);
    expect(result.b.monthlySurplus).toBeCloseTo(64_683.33, 2);
    expect(result.monthlySurplusDifference).toBeCloseTo(6_633.33, 2);
    expect(result.recurringAnnualBenefit).toBeCloseTo(79_600, 2);
  });

  it("compares salary on a CTC basis", () => {
    // A: 12,75,000 + 36,000 + 5,10,000×15/312 (24,519.23) = 13,35,519.23
    // B: 17,75,000 + 36,000 + 7,10,000×15/312 (34,134.62) = 18,45,134.62
    expect(result.a.ctcEquivalent).toBeCloseTo(1_335_519.23, 1);
    expect(result.salaryDifference).toBeCloseTo(509_615.38, 1);
  });

  it("finds the break-even take-home and CTC", () => {
    // Target 67,900 + 58,050 = 1,25,950 → fixed − tax = 15,49,800.
    // In the 15% slab: 0.844T + 1,99,800 = 15,49,800 → T = 15,99,526.07.
    // CTC = (T + 75,000 + 36,000) × 52 / 51 = 17,44,065.79.
    expect(result.breakEven.monthlyTakeHome).toBeCloseTo(125_950, 2);
    expect(result.breakEven.annualCtc).toBe(1_744_066);
    expect(result.breakEven.hikePercent).toBeCloseTo(30.59, 1);
  });

  it("keeps the refundable deposit out of expenses", () => {
    expect(result.relocation.oneTimeExpense).toBe(120_000);
    expect(result.relocation.netMovingCost).toBe(70_000);
    expect(result.relocation.initialCashRequired).toBe(270_000);
    expect(result.relocation.firstYearSurplus).toBeCloseTo(706_200, 2);
    expect(result.relocation.recoveryMonths).toBe(11); // 70,000 / 6,633.33 = 10.55

    const noDeposit = run(sideA, sideB, { ...costs, refundableDeposit: 0 });
    expect(noDeposit.relocation.initialCashRequired).toBe(70_000);
    expect(noDeposit.relocation.firstYearSurplus).toBeCloseTo(706_200, 2);
    expect(noDeposit.relocation.recoveryMonths).toBe(11);
    expect(noDeposit.b.monthlySpend).toBe(result.b.monthlySpend);
  });

  it("builds three years with one-time items only in year one", () => {
    expect(result.years.map((y) => Math.round(y.a))).toEqual([696_600, 696_600, 696_600]);
    expect(result.years.map((y) => Math.round(y.b))).toEqual([706_200, 776_200, 776_200]);
    expect(result.years[2].cumulativeA).toBeCloseTo(2_089_800, 1);
    expect(result.years[2].cumulativeB).toBeCloseTo(2_258_600, 1);
  });

  it("applies a raise only when entered", () => {
    // Year 2 at +10%: gross 14,02,500; taxable 13,27,500; tax (60,000 + 19,125) × 1.04 = 82,290.
    // Take-home 1,16,875 − 3,200 − 6,857.50 = 1,06,817.50 → (− 45,000) × 12 = 7,41,810.
    const raised = run({ ...sideA, pay: pay(1_275_000, { annualRaisePercent: 10 }) });
    expect(raised.years[1].a).toBeCloseTo(741_810, 2);
    expect(raised.a.annualSurplus).toBeCloseTo(696_600, 2);
  });

  it("varies rent in B by −10%, +10% and +20%", () => {
    expect(result.rentSensitivity.map((r) => Math.round(r.annualSurplusB))).toEqual([830_200, 722_200, 668_200]);
    expect(result.rentSensitivity.every((r) => Math.round(r.annualSurplusA) === 696_600)).toBe(true);
  });

  it("treats variable pay separately and tests 0%, expected and 100%", () => {
    // B variable 2,00,000 at 50%: extra 1,00,000 in the 20% slab costs 20,800 → 79,200.
    // At 100%: extra 2,00,000 costs 41,600 → 1,58,400.
    const withVariable = run(sideA, { ...sideB, pay: pay(1_775_000, { variableTarget: 200_000, payoutPercent: 50 }) });
    expect(withVariable.b.monthlySurplus).toBeCloseTo(64_683.33, 2);
    expect(withVariable.b.annualVariableNet).toBeCloseTo(79_200, 2);
    expect(withVariable.b.annualSurplus).toBeCloseTo(855_400, 2);
    expect(withVariable.variableSensitivity.map((r) => Math.round(r.annualSurplusB))).toEqual([776_200, 855_400, 934_600]);
  });

  it("taxes a joining bonus and uses it in recovery and year one", () => {
    // 1,00,000 more at 20% + cess = 20,800 tax → 79,200 net, above the 70,000 net cost.
    const bonus = run(sideA, sideB, { ...costs, joiningBonus: 100_000 });
    expect(bonus.relocation.joiningBonusTax).toBeCloseTo(20_800, 2);
    expect(bonus.relocation.joiningBonusNet).toBeCloseTo(79_200, 2);
    expect(bonus.relocation.recoveryMonths).toBe(0);
    expect(bonus.relocation.firstYearSurplus).toBeCloseTo(785_400, 2);
    expect(bonus.relocation.initialCashRequired).toBe(270_000);
  });

  it("caps reimbursement at the one-time costs", () => {
    const generous = run(sideA, sideB, { ...costs, employerReimbursement: 500_000 });
    expect(generous.relocation.reimbursementApplied).toBe(120_000);
    expect(generous.relocation.netMovingCost).toBe(0);
    expect(generous.relocation.initialCashRequired).toBe(200_000);
    expect(generous.relocation.recoveryMonths).toBe(0);
  });
});

describe("edge cases", () => {
  it("reports a negative surplus without flooring it", () => {
    // 1,03,050 − 1,50,000 = −46,950 a month.
    const result = evaluateSide({ ...sideA, expenses: { rent: 150_000 } });
    expect(result.monthlySurplus).toBeCloseTo(-46_950, 2);
    expect(result.annualSurplus).toBeCloseTo(-563_400, 2);
  });

  it("handles zero expenses", () => {
    const empty: SideInput = { ...sideA, expenses: {} };
    const result = run(empty, empty, NO_ONE_TIME_COSTS);
    expect(result.a.monthlySpend).toBe(0);
    expect(result.a.monthlySurplus).toBeCloseTo(103_050, 2);
    expect(result.breakEven.monthlyTakeHome).toBeCloseTo(103_050, 2);
    expect(result.relocation.initialCashRequired).toBe(0);
    expect(result.relocation.recoveryMonths).toBe(0);
  });

  it("never recovers when the destination leaves the same or less", () => {
    const dearer = { ...sideA, expenses: { ...sideA.expenses, rent: 40_000 } };
    const moving = { ...NO_ONE_TIME_COSTS, moving: 30_000 };
    expect(run(sideA, dearer, moving).relocation.recoveryMonths).toBeNull();
    expect(run(sideA, sideA, moving).relocation.recoveryMonths).toBeNull();
    expect(run(sideA, sideA, NO_ONE_TIME_COSTS).relocation.recoveryMonths).toBe(0);
  });

  it("uses an actual take-home override instead of the estimate", () => {
    const result = evaluateSide({ ...sideA, pay: pay(1_275_000, { monthlyTakeHomeOverride: 100_000 }) });
    expect(result.monthlyTakeHome).toBe(100_000);
    expect(result.monthlySurplus).toBe(55_000);
  });

  it("stays finite for zero and very high pay", () => {
    expect(evaluateSide({ ...sideA, pay: pay(0) }).monthlySurplus).toBe(-45_000);
    const high = run({ ...sideA, pay: pay(1_000_000_000) }, { ...sideB, pay: pay(1_000_000_000) });
    expect(Number.isFinite(high.recurringAnnualBenefit)).toBe(true);
    expect(high.a.monthlyTakeHome).toBeGreaterThan(0);
  });

  it("returns null break-even CTC beyond the search ceiling", () => {
    const result = run(sideA, { ...sideB, expenses: { rent: 5_000_000_000 } });
    expect(result.breakEven.annualCtc).toBeNull();
    expect(result.breakEven.hikePercent).toBeNull();
  });
});

describe("reverse mode", () => {
  it("matches the golden break-even without an offer", () => {
    const result = requiredPayElsewhere({
      current: sideA,
      destination: {
        expenses: sideB.expenses,
        officeDaysPerWeek: 3,
        commuteCostPerOfficeDay: 300,
        regime: "new",
        professionalTax: 2400,
        variableSharePercent: 0,
      },
    });
    expect(result.destinationMonthlySpend).toBeCloseTo(67_900, 2);
    expect(result.breakEven.annualCtc).toBe(1_744_066);
  });
});

describe("form parsing", () => {
  const form = { ...EMPTY_SIDE, amount: "15,00,000", expenses: { ...EMPTY_EXPENSES, rent: "25000" } };

  it("waits for the pay figure without showing an error", () => {
    expect(parseSide(EMPTY_SIDE)).toEqual({ input: null, errors: {} });
  });

  it("rejects negative values with field errors", () => {
    expect(parseSide({ ...form, amount: "-1" }).errors.amount).toBeDefined();
    const rent = parseSide({ ...form, expenses: { ...form.expenses, rent: "-500" } });
    expect(rent.input).toBeNull();
    expect(rent.errors.rent).toBe("Rent cannot be negative.");
    expect(parseCosts({ ...EMPTY_COSTS, moving: "-1" }).costs).toBeNull();
  });

  it("checks boundaries", () => {
    expect(parseSide({ ...form, amount: "10000000001" }).errors.amount).toBeDefined();
    expect(parseSide({ ...form, amount: "abc" }).errors.amount).toBeDefined();
    expect(parseSide({ ...form, variableTarget: "1600000" }).errors.variableTarget).toBeDefined();
    expect(parseSide({ ...form, payoutPercent: "201" }).errors.payoutPercent).toBeDefined();
    expect(parseSide({ ...form, work: "custom", officeDays: "8" }).errors.officeDays).toBeDefined();
    expect(parseSide({ ...form, work: "custom", officeDays: "7" }).input?.officeDaysPerWeek).toBe(7);
  });

  it("ignores commute cost when remote", () => {
    const parsed = parseSide({ ...form, work: "remote", commutePerDay: "400" });
    expect(parsed.input?.officeDaysPerWeek).toBe(0);
    expect(parsed.input?.commuteCostPerOfficeDay).toBe(0);
  });

  it("parses a destination without a pay figure", () => {
    expect(parseDestination(EMPTY_SIDE).input?.variableSharePercent).toBe(0);
    expect(parseDestination({ ...EMPTY_SIDE, variableShare: "95" }).input).toBeNull();
  });
});

describe("illustrative examples and share cards", () => {
  it("parses and computes every example", () => {
    for (const example of CITY_EXAMPLES) {
      const a = parseSide(example.a).input;
      const b = parseSide(example.b).input;
      const parsed = parseCosts(example.costs).costs;
      expect(a && b && parsed, example.id).toBeTruthy();
      const result = compareRelocation({ a: a!, b: b!, costs: parsed! });
      expect(Number.isFinite(result.recurringAnnualBenefit)).toBe(true);
    }
  });

  it("keeps rupees and place names off the default card", () => {
    const places = /Mumbai|Pune|Bengaluru|Hyderabad|Home town/;
    const comparison = comparisonShareCards(run(), { mode: "cities", illustrative: false });
    const reverse = reverseShareCards(
      requiredPayElsewhere({ current: sideA, destination: { ...sideB, regime: "new", variableSharePercent: 0 } }),
      { mode: "reverse", illustrative: true }
    );
    for (const card of [comparison.card, reverse.card]) {
      expect(JSON.stringify(card)).not.toContain("₹");
      expect(JSON.stringify(card)).not.toMatch(places);
    }
    expect(comparison.card.supporting).toContain("Moving costs recovered in 11 months");
    expect(JSON.stringify(comparison.cardWithAmounts)).toContain("₹2,70,000");
    expect(reverse.card.badge).toBe("Illustrative");
  });
});
