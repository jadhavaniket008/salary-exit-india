import { describe, expect, it } from "vitest";
import {
  formatRunway,
  runResignationPlan,
  SCENARIO_IDS,
  type ResignationInput,
} from "@/lib/financial/resignation/engine";
import {
  EMPTY_FORM,
  EXAMPLE_FORM,
  hasMinimumInputs,
  parseResignationForm,
  type ResignationForm,
} from "@/lib/financial/resignation/form";
import { addMonths, monthKeyFromDate, monthLabel } from "@/lib/financial/resignation/months";
import { resignationShareCard } from "@/lib/financial/resignation/share";

const BASE: ResignationInput = {
  liquidSavings: 0,
  restrictedSavings: 0,
  emergencyReserve: 0,
  confirmedReceivables: 0,
  expectedFinalSettlement: 0,
  outstandingSalary: 0,
  leaveEncashment: 0,
  gratuity: 0,
  settlementMonth: 3,
  noticeBuyout: 0,
  retentionRepayment: 0,
  joiningBonusClawback: 0,
  oneTimeExpenses: 0,
  rent: 0,
  emi: 0,
  childcare: 0,
  insurance: 0,
  household: 0,
  medical: 0,
  otherMonthly: 0,
  breakIncome: 0,
  breakIncomeStartMonth: 1,
  newJobStartMonth: null,
  newJobTakeHome: 0,
  breakMonths: 6,
  stressDelayMonths: 2,
  stressExpenseIncreasePercent: 10,
};

const plan = (overrides: Partial<ResignationInput>) => runResignationPlan({ ...BASE, ...overrides });

function parsed(form: ResignationForm): ResignationInput {
  const result = parseResignationForm(form);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.input;
}

describe("resignation runway: worked example", () => {
  // Monthly expenses 25,000 + 10,000 + 3,000 + 15,000 + 5,000 = 58,000.
  // Usable cash 600,000 − 100,000 reserve = 500,000; one-time 30,000 in month 1.
  // Uncertain 90,000 + 60,000 + 40,000 = 190,000 in month 3; income 20,000 from month 4.
  const result = runResignationPlan(parsed(EXAMPLE_FORM));
  const closing = (id: "expected" | "stress") => result.scenarios[id].rows.map((r) => r.closing);

  it("separates confirmed cash, settlement and costs", () => {
    expect(result.confirmedCash).toBe(500_000);
    expect(result.estimatedSettlement).toBe(190_000);
    expect(result.initialCosts).toBe(30_000);
    expect(result.cashAfterInitialCosts).toBe(470_000);
    expect(result.monthlyExpenses).toBe(58_000);
    expect(result.netBurnAtStart).toBe(58_000);
    expect(result.netBurnChange).toEqual({ month: 4, netBurn: 38_000 });
  });

  it("conservative: 470,000 / 58,000 covers 8 months", () => {
    // 8 × 58,000 = 464,000; 9 × 58,000 = 522,000.
    expect(result.scenarios.conservative.runway).toEqual({ kind: "exhausted", months: 8, exhaustionMonth: 9 });
  });

  it("expected: 15 months, settlement counted only in month 3", () => {
    // 412,000; 354,000; 354,000 + 190,000 − 58,000 = 486,000; then −38,000 a month.
    // 486,000 − 12 × 38,000 = 30,000 at month 15; −8,000 at month 16.
    expect(closing("expected").slice(0, 3)).toEqual([412_000, 354_000, 486_000]);
    expect(closing("expected")[14]).toBe(30_000);
    expect(closing("expected")[15]).toBe(-8_000);
    expect(result.scenarios.expected.runway).toEqual({ kind: "exhausted", months: 15, exhaustionMonth: 16 });
  });

  it("stress: settlement in month 5 and expenses 63,800 give 13 months", () => {
    // 406,200; 342,400; 278,600; 234,800; 234,800 + 190,000 + 20,000 − 63,800 = 381,000;
    // then −43,800 a month: 30,600 at month 13, −13,200 at month 14.
    expect(closing("stress").slice(0, 5)).toEqual([406_200, 342_400, 278_600, 234_800, 381_000]);
    expect(closing("stress")[12]).toBe(30_600);
    expect(closing("stress")[13]).toBe(-13_200);
    expect(result.scenarios.stress.runway).toEqual({ kind: "exhausted", months: 13, exhaustionMonth: 14 });
  });

  it("required savings for a 9-month break", () => {
    // Expected from zero: −88k, −146k, −14k, −52k, −90k, −128k, −166k, −204k, −242k.
    // 242,000 + 100,000 reserve.
    expect(result.requiredSavingsExpected).toBe(342_000);
    // Conservative: 30,000 + 9 × 58,000 = 552,000, + 100,000 reserve.
    expect(result.requiredSavingsConservative).toBe(652_000);
  });

  it("maps the exhaustion month to a calendar month", () => {
    expect(monthLabel("2027-01", 9)).toBe("Sep 2027");
    expect(monthLabel("2027-01", 16)).toBe("Apr 2028");
    expect(monthLabel("2027-01", 14)).toBe("Feb 2028");
  });
});

describe("resignation runway: delayed settlement", () => {
  const input = { liquidSavings: 100_000, household: 40_000, expectedFinalSettlement: 200_000 };

  it("counts the settlement from its receipt month", () => {
    // 60,000; 20,000; 180,000; 140,000; 100,000; 60,000; 20,000; −20,000.
    const result = plan(input);
    expect(result.scenarios.expected.runway).toEqual({ kind: "exhausted", months: 7, exhaustionMonth: 8 });
    expect(result.scenarios.expected.rows.slice(0, 2).map((r) => r.settlementIn)).toEqual([0, 0]);
    expect(result.scenarios.conservative.runway).toEqual({ kind: "exhausted", months: 2, exhaustionMonth: 3 });
  });

  it("does not let a late settlement rescue an earlier shortfall", () => {
    // Delay 2 → month 5, but month 3 is already −20,000.
    const result = plan(input);
    for (const id of ["delayed", "stress"] as const) {
      expect(result.scenarios[id].runway).toEqual({ kind: "exhausted", months: 2, exhaustionMonth: 3 });
      expect(result.scenarios[id].rows.slice(0, 4).every((r) => r.settlementIn === 0)).toBe(true);
      expect(result.scenarios[id].rows[4].settlementIn).toBe(200_000);
    }
  });

  it("treats all four uncertain amounts the same way", () => {
    const result = plan({
      liquidSavings: 100_000,
      household: 40_000,
      outstandingSalary: 50_000,
      leaveEncashment: 50_000,
      gratuity: 100_000,
    });
    expect(result.estimatedSettlement).toBe(200_000);
    expect(result.confirmedCash).toBe(100_000);
    expect(result.scenarios.expected.runway).toEqual({ kind: "exhausted", months: 7, exhaustionMonth: 8 });
    expect(result.scenarios.conservative.rows.every((r) => r.settlementIn === 0)).toBe(true);
  });
});

describe("resignation runway: reserve, restricted savings and costs", () => {
  it("preserves the reserve and ignores restricted savings", () => {
    // Usable 300,000 / 50,000 = exactly 6 months, ending at zero.
    const input = { liquidSavings: 500_000, emergencyReserve: 200_000, rent: 50_000 };
    const without = plan(input);
    const withRestricted = plan({ ...input, restrictedSavings: 10_000_000 });
    expect(without.scenarios.expected.rows[5].closing).toBe(0);
    expect(without.scenarios.expected.runway).toEqual({ kind: "exhausted", months: 6, exhaustionMonth: 7 });
    expect(withRestricted).toEqual(without);
    // Dec 2026 start: month 7 is Jun 2027.
    expect(monthLabel("2026-12", 7)).toBe("Jun 2027");
  });

  it("reports zero runway when the reserve exceeds liquid savings", () => {
    const result = plan({ liquidSavings: 50_000, emergencyReserve: 80_000, rent: 10_000 });
    expect(result.confirmedCash).toBe(-30_000);
    expect(result.scenarios.expected.runway).toEqual({ kind: "exhausted", months: 0, exhaustionMonth: 1 });
    // 6 × 10,000 + 80,000 reserve.
    expect(result.requiredSavingsExpected).toBe(140_000);
  });

  it("reports zero runway when exit costs exceed cash", () => {
    const result = plan({ liquidSavings: 100_000, noticeBuyout: 150_000, rent: 20_000 });
    expect(result.cashAfterInitialCosts).toBe(-50_000);
    expect(formatRunway(result.scenarios.expected.runway)).toBe("0 months");
    expect(result.requiredSavingsExpected).toBe(270_000);
  });

  it("adds every exit cost once and confirmed receivables in month 1", () => {
    const result = plan({
      liquidSavings: 100_000,
      confirmedReceivables: 20_000,
      noticeBuyout: 10_000,
      retentionRepayment: 20_000,
      joiningBonusClawback: 30_000,
      oneTimeExpenses: 40_000,
      rent: 5_000,
    });
    // 100,000 + 20,000 − 100,000 − 5,000 = 15,000; then 10,000, 5,000, 0, −5,000.
    expect(result.initialCosts).toBe(100_000);
    expect(result.scenarios.conservative.rows[0].closing).toBe(15_000);
    expect(result.scenarios.conservative.runway).toEqual({ kind: "exhausted", months: 4, exhaustionMonth: 5 });
  });
});

describe("resignation runway: income, horizon and expense changes", () => {
  it("is indefinite when income covers expenses", () => {
    const result = plan({ liquidSavings: 10_000, rent: 30_000, breakIncome: 45_000 });
    expect(result.scenarios.expected.runway).toEqual({ kind: "indefinite" });
    expect(result.netBurnAtStart).toBe(-15_000);
    expect(formatRunway(result.scenarios.expected.runway)).toBe("Indefinite while income ≥ expenses");
    // Conservative excludes expected income.
    expect(result.scenarios.conservative.runway).toEqual({ kind: "exhausted", months: 0, exhaustionMonth: 1 });
    expect(result.requiredSavingsExpected).toBe(0);
  });

  it("is indefinite after income starts only if cash lasts until then", () => {
    const later = { rent: 30_000, breakIncome: 30_000, breakIncomeStartMonth: 3 };
    expect(plan({ ...later, liquidSavings: 60_000 }).scenarios.expected.runway).toEqual({ kind: "indefinite" });
    expect(plan({ ...later, liquidSavings: 59_999 }).scenarios.expected.runway).toEqual({
      kind: "exhausted",
      months: 1,
      exhaustionMonth: 2,
    });
  });

  it("applies a new job from its month and drops it in the no-job case", () => {
    const result = plan({
      liquidSavings: 100_000,
      rent: 30_000,
      breakIncome: 5_000,
      newJobStartMonth: 3,
      newJobTakeHome: 80_000,
    });
    // Income 5,000, 5,000, then 80,000 (break income stops).
    expect(result.scenarios.expected.rows.slice(0, 4).map((r) => r.income)).toEqual([5_000, 5_000, 80_000, 80_000]);
    expect(result.scenarios.expected.runway).toEqual({ kind: "indefinite" });
    // Net 25,000 a month: 4 months covered.
    expect(result.scenarios.noJob.runway).toEqual({ kind: "exhausted", months: 4, exhaustionMonth: 5 });
  });

  it("handles zero expenses", () => {
    expect(plan({}).scenarios.expected.runway).toEqual({ kind: "indefinite" });
    expect(plan({ liquidSavings: 100 }).scenarios.conservative.runway).toEqual({ kind: "indefinite" });
    expect(plan({ oneTimeExpenses: 1 }).scenarios.expected.runway).toEqual({
      kind: "exhausted",
      months: 0,
      exhaustionMonth: 1,
    });
  });

  it("caps the horizon at 120 months", () => {
    // 1,200,000 / 10,000 = exactly 120 covered months.
    expect(plan({ liquidSavings: 1_200_000, rent: 10_000 }).scenarios.expected.runway).toEqual({
      kind: "beyondHorizon",
    });
    expect(plan({ liquidSavings: 1_190_000, rent: 10_000 }).scenarios.expected.runway).toEqual({
      kind: "exhausted",
      months: 119,
      exhaustionMonth: 120,
    });
    expect(formatRunway({ kind: "beyondHorizon" })).toBe("Not exhausted within 10 years");
  });

  it("applies expense increases and reductions", () => {
    const result = plan({ liquidSavings: 100_000, rent: 25_000 });
    const months = (id: (typeof SCENARIO_IDS)[number]) => {
      const runway = result.scenarios[id].runway;
      return runway.kind === "exhausted" ? runway.months : runway.kind;
    };
    expect(months("expected")).toBe(4); // 100,000 / 25,000
    expect(months("expensesUp10")).toBe(3); // 27,500
    expect(months("expensesUp20")).toBe(3); // 30,000
    expect(months("expensesDown10")).toBe(4); // 22,500
    expect(months("expensesDown20")).toBe(5); // 20,000 exactly
  });

  it("does not lose an exactly covered month to floating-point noise", () => {
    // 40,000 + 10% = 44,000; 88,000 covers exactly two months.
    const result = plan({ liquidSavings: 88_000, rent: 40_000 });
    expect(result.scenarios.expensesUp10.runway).toEqual({ kind: "exhausted", months: 2, exhaustionMonth: 3 });
  });

  it("stays finite with very large values", () => {
    const result = plan({ liquidSavings: 10_000_000_000, rent: 10_000_000_000 });
    expect(result.scenarios.expected.runway).toEqual({ kind: "exhausted", months: 1, exhaustionMonth: 2 });
    expect(Number.isFinite(result.requiredSavingsExpected)).toBe(true);
  });
});

describe("resignation form parsing", () => {
  const errorsFor = (overrides: Partial<ResignationForm>) => {
    const result = parseResignationForm({ ...EMPTY_FORM, ...overrides });
    return result.ok ? {} : result.errors;
  };

  it("treats blank amounts as zero and accepts Indian grouping", () => {
    const input = parsed({ ...EMPTY_FORM, liquidSavings: "₹5,00,000" });
    expect(input.liquidSavings).toBe(500_000);
    expect(input.rent).toBe(0);
    expect(input.newJobStartMonth).toBeNull();
  });

  it("rejects negative, non-numeric and oversized values", () => {
    expect(errorsFor({ rent: "-1" }).rent).toBe("Rent cannot be negative.");
    expect(errorsFor({ liquidSavings: "abc" }).liquidSavings).toBeDefined();
    expect(errorsFor({ gratuity: "100000000000" }).gratuity).toBeDefined();
    expect(errorsFor({ stressExpenseIncreasePercent: "-5" }).stressExpenseIncreasePercent).toBeDefined();
    expect(errorsFor({ stressDelayMonths: "-1" }).stressDelayMonths).toBeDefined();
  });

  it("validates month fields", () => {
    expect(errorsFor({ breakMonths: "0" }).breakMonths).toBeDefined();
    expect(errorsFor({ breakMonths: "121" }).breakMonths).toBeDefined();
    expect(errorsFor({ breakMonths: "2.5" }).breakMonths).toBe("Career-break months must be a whole number.");
    expect(errorsFor({ breakMonths: "120" })).toEqual({});
  });

  it("requires new job month and take-home together", () => {
    expect(errorsFor({ newJobStartMonth: "4" }).newJobTakeHome).toBeDefined();
    expect(errorsFor({ newJobTakeHome: "80000" }).newJobStartMonth).toBeDefined();
    expect(errorsFor({ newJobStartMonth: "4", newJobTakeHome: "80000" })).toEqual({});
  });

  it("waits for savings and an expense before showing results", () => {
    expect(hasMinimumInputs(EMPTY_FORM)).toBe(false);
    expect(hasMinimumInputs({ ...EMPTY_FORM, liquidSavings: "1" })).toBe(false);
    expect(hasMinimumInputs({ ...EMPTY_FORM, liquidSavings: "1", rent: "0" })).toBe(true);
  });
});

describe("resignation months and share card", () => {
  it("adds months across years", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", 119)).toBe("2036-12");
    expect(addMonths("bad", 1)).toBeNull();
    expect(monthLabel(null, 3)).toBe("Month 3");
    expect(monthKeyFromDate(new Date(2026, 11, 31))).toBe("2026-12");
  });

  it("shares durations only, never amounts", () => {
    const card = resignationShareCard(runResignationPlan(parsed(EXAMPLE_FORM)), true);
    expect(card.primaryValue).toBe("15 months");
    expect(card.supporting).toEqual(["Confirmed cash only: 8 months", "Stress case: 13 months", "Amounts are not shown"]);
    expect(card.badge).toBe("Illustrative");
    const text = JSON.stringify(card);
    expect(text).not.toContain("₹");
    expect(text).not.toMatch(/\d{3,}/);
  });
});
