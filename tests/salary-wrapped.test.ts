import { describe, expect, it } from "vitest";
import { computeWrapped, emptyPayEntry, wrappedSteps, type PayEntry, type WrappedInput } from "@/lib/financial/wrapped/engine";
import {
  emptyForm,
  emptyPayForm,
  exampleForm,
  fillMonths,
  hasPay,
  isExample,
  parseSavedForm,
  parseWrappedForm,
  serializeForm,
} from "@/lib/financial/wrapped/form";
import { buildWrappedCards, formatMonths } from "@/lib/financial/wrapped/share";
import { NOT_ENTERED, summaryRows } from "@/lib/financial/wrapped/summary";
import { CURRENT_WRAPPED_YEAR, getWrappedYear } from "@/lib/financial/wrapped/years";
import type { ShareCard } from "@/lib/sharing/card";

const pay = (values: Partial<PayEntry> = {}): PayEntry => ({ ...emptyPayEntry(), ...values });

function input(overrides: Partial<WrappedInput> = {}): WrappedInput {
  return {
    mode: "monthly",
    months: Array.from({ length: 12 }, () => pay()),
    annual: pay(),
    monthlyExpenses: null,
    annualSavings: null,
    liquidSavings: null,
    previousGross: null,
    previousTakeHome: null,
    hoursPerWeek: null,
    weeksWorked: null,
    ...overrides,
  };
}

/** First `count` months carry `values`; the rest are blank. */
const months = (count: number, values: Partial<PayEntry>) =>
  Array.from({ length: 12 }, (_, i) => (i < count ? pay(values) : pay()));

const example = () => parseWrappedForm(exampleForm()).input;

const cardText = (card: ShareCard) =>
  [card.kicker, card.headline, card.primaryValue, card.primaryLabel, ...card.supporting, card.cta].join(" | ");

describe("golden year (illustrative example)", () => {
  const result = computeWrapped(example());

  it("totals earnings, take-home and deductions", () => {
    // Regular gross: 3 × 1,00,000 + 9 × 1,10,000 = 12,90,000; plus bonus 50,000.
    expect(result.totals.gross.value).toBe(1_290_000);
    expect(result.totalEarnings).toBe(1_340_000);
    // Take-home: 3 × 88,800 + 9 × 97,000 = 11,39,400; plus bonus credited 40,000.
    expect(result.totalTakeHome).toBe(1_179_400);
    expect(result.averageMonthlyTakeHome).toBeCloseTo(1_179_400 / 12, 6);
    // TDS: 5,000 + 5,000 + 15,000 + 9 × 6,200 = 80,800.
    expect(result.totals.tds.value).toBe(80_800);
    // PF: 3 × 6,000 + 9 × 6,600 = 77,400; PT: 12 × 200 = 2,400.
    expect(result.totals.employeePf.value).toBe(77_400);
    expect(result.totals.employerPf.value).toBe(77_400);
    expect(result.totalDeductions).toBe(80_800 + 77_400 + 2_400);
    // 80,800 / 13,40,000 = 6.0299%.
    expect(result.tdsShare.value).toBeCloseTo(6.0299, 3);
    expect(result.tdsSplit).toEqual({ janToMar: 25_000, aprToDec: 55_800 });
  });

  it("computes growth, savings, hourly earnings and runway", () => {
    // 1,40,000 / 12,00,000 = 11.667%; 1,07,400 / 10,72,000 = 10.019%.
    expect(result.grossGrowth.value).toBeCloseTo(11.6667, 3);
    expect(result.takeHomeGrowth.value).toBeCloseTo(10.0187, 3);
    expect(result.changes).toHaveLength(1);
    expect(result.changes[0]).toMatchObject({ field: "gross", toMonth: 3, from: 100_000, to: 110_000 });
    expect(result.withinYearGrowth?.percent).toBeCloseTo(10, 6);
    // 11,79,400 − 12 × 55,000 = 5,19,400; / 11,79,400 = 44.039%.
    expect(result.savings).toMatchObject({ value: 519_400, source: "derived", months: 12 });
    expect(result.savings.ratePercent).toBeCloseTo(44.039, 2);
    // 45 × 48 = 2,160 paid hours; 11,79,400 / 2,160 = 546.0185.
    expect(result.paidHours).toBe(2160);
    expect(result.hourly.value).toBeCloseTo(546.0185, 3);
    // 3,30,000 / 55,000 = 6.
    expect(result.runwayMonths.value).toBe(6);
    expect(result.highestMonth).toEqual({ month: 2, amount: 128_800 });
    expect(result.lowestMonth).toEqual({ month: 0, amount: 88_800 });
    expect(result.warnings).toEqual([]);
  });
});

describe("annual totals mode", () => {
  it("hourly = take-home / paid hours and no tax-year split", () => {
    // 9,60,000 / (40 × 48 = 1,920) = 500.
    const result = computeWrapped(
      input({ mode: "annual", annual: pay({ takeHome: 960_000 }), hoursPerWeek: 40, weeksWorked: 48 }),
    );
    expect(result.hourly.value).toBe(500);
    expect(result.tdsSplit).toBeNull();
    expect(result.changes).toEqual([]);
    expect(result.takeHomeMonths).toBe(12);
  });

  it("allows negative savings", () => {
    // 6,00,000 − 12 × 60,000 = −1,20,000, which is −20% of take-home.
    const result = computeWrapped(input({ mode: "annual", annual: pay({ takeHome: 600_000 }), monthlyExpenses: 60_000 }));
    expect(result.savings.value).toBe(-120_000);
    expect(result.savings.ratePercent).toBeCloseTo(-20, 6);
  });
});

describe("runway and zero boundaries", () => {
  it("is null when expenses are zero", () => {
    const result = computeWrapped(input({ monthlyExpenses: 0, liquidSavings: 100_000 }));
    expect(result.runwayMonths.value).toBeNull();
    expect(result.runwayMonths.reason).toMatch(/expenses are 0/);
  });

  it("is zero with no savings and null when either figure is missing", () => {
    expect(computeWrapped(input({ monthlyExpenses: 10_000, liquidSavings: 0 })).runwayMonths.value).toBe(0);
    expect(computeWrapped(input({ monthlyExpenses: 10_000 })).runwayMonths.value).toBeNull();
    expect(computeWrapped(input({ liquidSavings: 10_000 })).runwayMonths.value).toBeNull();
  });

  it("does not divide by zero hours, pay or previous year", () => {
    const zero = computeWrapped(
      input({ months: months(12, { gross: 0, takeHome: 0, tds: 0 }), previousGross: 0, hoursPerWeek: 0, weeksWorked: 48, monthlyExpenses: 0 }),
    );
    expect(zero.hourly.value).toBeNull();
    expect(zero.grossGrowth.value).toBeNull();
    expect(zero.tdsShare.value).toBeNull();
    expect(zero.savings.value).toBe(0);
    expect(zero.savings.ratePercent).toBeNull();
    expect(zero.totalEarnings).toBe(0);
  });
});

describe("missing values are never invented", () => {
  it("keeps everything null with no entries", () => {
    const empty = input();
    const result = computeWrapped(empty);
    expect(result.totalEarnings).toBeNull();
    expect(result.totalTakeHome).toBeNull();
    expect(result.totalDeductions).toBeNull();
    expect(result.savings.value).toBeNull();
    expect(result.hourly.value).toBeNull();
    expect(hasPay(empty)).toBe(false);
    const rows = summaryRows(2026, empty, result);
    expect(rows.find((r) => r.label === "Income tax deducted (TDS)")?.value).toBe(NOT_ENTERED);
  });

  it("does not scale a partial year up", () => {
    const partial = input({
      months: months(3, { takeHome: 50_000 }),
      monthlyExpenses: 30_000,
      previousTakeHome: 500_000,
      hoursPerWeek: 40,
      weeksWorked: 12,
    });
    const result = computeWrapped(partial);
    expect(result.totalTakeHome).toBe(150_000);
    // Expenses for the same 3 months: 1,50,000 − 90,000 = 60,000 (40%).
    expect(result.savings).toMatchObject({ value: 60_000, months: 3 });
    expect(result.savings.ratePercent).toBeCloseTo(40, 6);
    expect(result.takeHomeGrowth.value).toBeNull();
    expect(result.hourly.value).toBeNull();
    expect(result.warnings.join(" ")).toMatch(/3 of 12 months/);
  });

  it("gives no savings rate for entered annual savings on a partial year", () => {
    const result = computeWrapped(input({ months: months(3, { takeHome: 50_000 }), annualSavings: 100_000 }));
    expect(result.savings).toMatchObject({ value: 100_000, source: "entered", ratePercent: null });
  });

  it("flags one-sided bonus entries and different TDS coverage", () => {
    const list = months(12, { gross: 100_000, takeHome: 90_000 });
    list[0] = { ...list[0], bonusGross: 20_000, tds: 1_000 };
    const result = computeWrapped(input({ months: list }));
    expect(result.totalEarnings).toBe(1_220_000);
    expect(result.totalTakeHome).toBe(1_080_000);
    expect(result.warnings.join(" ")).toMatch(/Jan: bonus credited is not entered/);
    expect(result.tdsShare.value).toBeNull();
  });
});

describe("form parsing", () => {
  it("accepts Indian separators and very high values within the limit", () => {
    const form = emptyForm();
    form.months[0].gross = "₹1,00,000";
    form.months[1].gross = "10000000000";
    const { input: parsed, errors } = parseWrappedForm(form);
    expect(errors).toEqual({});
    expect(parsed.months[0].gross).toBe(100_000);
    expect(parsed.months[1].gross).toBe(10_000_000_000);
    expect(parsed.months[2].gross).toBeNull();
  });

  it("rejects negative, oversized and non-numeric values", () => {
    const form = emptyForm();
    form.months[0].gross = "-1";
    form.months[1].takeHome = "10000000001";
    form.monthlyExpenses = "abc";
    form.hoursPerWeek = "169";
    form.weeksWorked = "54";
    const { errors } = parseWrappedForm(form);
    expect(Object.keys(errors).sort()).toEqual(["hoursPerWeek", "m0.gross", "m1.takeHome", "monthlyExpenses", "weeksWorked"]);
    expect(errors["m0.gross"]).toMatch(/cannot be negative/);
  });

  it("ignores the inactive mode", () => {
    const form = { ...emptyForm(), mode: "annual" as const };
    form.months[0].gross = "-1";
    form.annual.gross = "1200000";
    const { input: parsed, errors } = parseWrappedForm(form);
    expect(errors).toEqual({});
    expect(computeWrapped(parsed).totalEarnings).toBe(1_200_000);
  });

  it("fills all months with regular figures only", () => {
    const start = emptyForm().months;
    start[2] = { ...start[2], bonusGross: "5000", tds: "900" };
    const filled = fillMonths(start, { ...emptyPayForm(), gross: "70000", bonusGross: "1" });
    expect(filled.every((m) => m.gross === "70000")).toBe(true);
    expect(filled[2]).toMatchObject({ bonusGross: "5000", tds: "900" });
    expect(filled[0].bonusGross).toBe("");
  });

  it("round-trips the opt-in saved copy and rejects anything else", () => {
    const form = exampleForm();
    expect(parseSavedForm(serializeForm(form))).toEqual(form);
    expect(isExample(form)).toBe(true);
    expect(isExample(emptyForm())).toBe(false);
    for (const bad of [null, "", "{", "{}", JSON.stringify({ version: 2, form }), JSON.stringify({ version: 1, form: { ...form, months: [] } })]) {
      expect(parseSavedForm(bad)).toBeNull();
    }
  });
});

describe("screens, sharing and years", () => {
  it("shows the growth screen only with a comparison or a pay change", () => {
    const flat = input({ months: months(12, { gross: 100_000 }) });
    expect(wrappedSteps(flat, computeWrapped(flat)).map((s) => s.id)).not.toContain("growth");
    expect(wrappedSteps(flat, computeWrapped(flat))).toHaveLength(9);
    const withPrevious = { ...flat, previousGross: 1_000_000 };
    expect(wrappedSteps(withPrevious, computeWrapped(withPrevious))).toHaveLength(10);
  });

  it("keeps amounts off the default card", () => {
    const cards = buildWrappedCards(2026, computeWrapped(example()), true);
    expect(cards).not.toBeNull();
    expect(cards?.card).toMatchObject({ primaryValue: "+11.7%", badge: "Illustrative" });
    expect(cards?.card.supporting).toEqual(["44% savings rate", "6 months of financial runway"]);
    // Ignoring the year, the default card has no rupee sign and no long or grouped number.
    expect(cardText(cards!.card).replace(/20\d\d/g, "")).not.toMatch(/₹|\d{4,}|\d,\d/);
    expect(cardText(cards!.cardWithAmounts!)).toContain("₹11,79,400");
  });

  it("falls back to the in-year change and returns null with nothing to show", () => {
    const list = months(12, { gross: 100_000 });
    list[11] = pay({ gross: 120_000 });
    const card = buildWrappedCards(2026, computeWrapped(input({ months: list })), false)?.card;
    expect(card).toMatchObject({ primaryValue: "+20%", primaryLabel: "monthly gross change, Jan to Dec", badge: "Estimate" });
    expect(buildWrappedCards(2026, computeWrapped(input({ months: months(12, { gross: 1 }) })), false)).toBeNull();
  });

  it("formats months and exposes the year configuration", () => {
    expect(formatMonths(1)).toBe("1 month");
    expect(formatMonths(6.25)).toBe("6.3 months");
    expect(CURRENT_WRAPPED_YEAR).toBe(getWrappedYear(2026));
    expect(getWrappedYear(2026)).toMatchObject({
      path: "/salary-wrapped/2026",
      janToMarTaxPeriod: "FY 2025-26",
      aprToDecTaxPeriod: "Tax Year 2026–27",
    });
    expect(() => getWrappedYear(2027)).toThrow();
  });
});
