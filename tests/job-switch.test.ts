import { describe, expect, it } from "vitest";
import { buildChecklistCsv, buildChecklistText } from "@/lib/financial/job-switch/checklist";
import {
  computeJobSwitch,
  type CurrentEmployer,
  type JobSwitchInput,
  type JobSwitchResult,
  type PreviousEmployer,
} from "@/lib/financial/job-switch/engine";
import { EMPTY_FORM, EXAMPLE_FORM, hasPayEntered, parseJobSwitchForm } from "@/lib/financial/job-switch/form";
import { buildForm122Text, EXAMPLE_FORM122, form122Errors } from "@/lib/financial/job-switch/form122";
import {
  buildForm124Text,
  HRA_50_PERCENT_CITIES,
  landlordPanRequired,
} from "@/lib/financial/job-switch/form124";

const NO_DEDUCTIONS = { section123: 0, professionalTax: 0, homeLoanInterest: 0, ownNps: 0, other: 0 };

function prev(patch: Partial<PreviousEmployer> = {}): PreviousEmployer {
  return {
    start: "2026-04-01",
    end: "2026-08-31",
    salaryPaid: 0,
    salaryBasis: "gross",
    exemptions: 0,
    settlement: 0,
    tds: 0,
    declared: false,
    ...patch,
  };
}

function cur(patch: Partial<CurrentEmployer> = {}): CurrentEmployer {
  return {
    start: "2026-09-01",
    lastPaidMonth: 8,
    salaryPaid: 0,
    exemptions: 0,
    joiningBonus: 0,
    tdsSoFar: 0,
    monthlySalary: 0,
    otherExpectedPay: 0,
    monthlyTds: null,
    ...patch,
  };
}

function input(patch: Partial<JobSwitchInput> = {}): JobSwitchInput {
  return {
    regime: "new",
    residency: "under60",
    previous: [prev()],
    current: cur(),
    otherIncome: 0,
    otherTds: 0,
    otherDeclared: false,
    deductions: NO_DEDUCTIONS,
    unsupportedIncome: [],
    ...patch,
  };
}

function solve(value: JobSwitchInput): JobSwitchResult {
  const outcome = computeJobSwitch(value);
  if (!outcome.ok) throw new Error(outcome.issues.map((i) => i.message).join(" | "));
  return outcome.result;
}

function issueFields(value: JobSwitchInput): string[] {
  const outcome = computeJobSwitch(value);
  return outcome.ok ? [] : outcome.issues.map((i) => i.field);
}

/** Two employers who each paid `each`, with no payroll months left. */
function evenSplit(each: number, regime: "new" | "old" = "new"): JobSwitchInput {
  return input({
    regime,
    previous: [prev({ end: "2026-09-30", salaryPaid: each })],
    current: cur({ start: "2026-10-01", lastPaidMonth: 11, salaryPaid: each }),
  });
}

describe("job switch: two employers with a shortfall (illustrative example)", () => {
  // Previous 5,00,000 + current 6,00,000 paid + 3 × 1,50,000 = 15,50,000.
  // Less 75,000 = 14,75,000. Tax: 20,000 + 40,000 + 15% × 2,75,000 (41,250) = 1,01,250; cess 4,050 → 1,05,300.
  const parsed = parseJobSwitchForm(EXAMPLE_FORM);
  if (!parsed.ok) throw new Error("example must parse");
  const result = solve(parsed.input);

  it("combines salary with one standard deduction", () => {
    expect(result.grossSalary).toBe(1_550_000);
    expect(result.selected.standardDeduction).toBe(75_000);
    expect(result.selected.taxableIncome).toBe(1_475_000);
    expect(result.selected.liability).toBeCloseTo(105_300, 6);
  });

  it("spreads the shortfall over January to March", () => {
    expect(result.remainingMonths).toBe(3);
    expect(result.selected.balance).toBeCloseTo(105_300, 6);
    expect(result.selected.additionalPerMonth).toBeCloseTo(35_100, 6);
    expect(result.selected.requiredMonthlyTds).toBeCloseTo(35_100, 6);
  });

  it("shows each employer alone owes nothing", () => {
    // 4,25,000 and 9,75,000 taxable are both within the ₹12 lakh rebate.
    const { separate } = result.selected;
    expect(separate.rows.map((r) => r.taxableIncome)).toEqual([425_000, 975_000]);
    expect(separate.taxTotal).toBe(0);
    expect(separate.standardDeductionTotal).toBe(150_000);
    expect(separate.gap).toBeCloseTo(105_300, 6);
  });

  it("compares declaring with not declaring", () => {
    const { noneDeclared, allDeclared } = result.selected.scenarios;
    expect(noneDeclared.balance).toBeCloseTo(105_300, 6);
    expect(noneDeclared.remainingTds).toBe(0);
    expect(allDeclared.monthlyTds).toBeCloseTo(35_100, 6);
    expect(allDeclared.balance).toBeCloseTo(0, 6);
  });
});

describe("job switch: excess TDS", () => {
  // 9,00,000 + 6,00,000 + 3 × 1,00,000 = 18,00,000 → taxable 17,25,000.
  // 20,000 + 40,000 + 60,000 + 20% × 1,25,000 = 1,45,000; × 1.04 = 1,50,800.
  // TDS 1,50,000 + 60,000 + 3 × 10,000 = 2,40,000 → excess 89,200.
  const result = solve(
    input({
      previous: [prev({ end: "2026-06-30", salaryPaid: 900_000, tds: 150_000 })],
      current: cur({ start: "2026-07-01", salaryPaid: 600_000, tdsSoFar: 60_000, monthlySalary: 100_000, monthlyTds: 10_000 }),
    }),
  );

  it("reports a negative balance and no extra deduction", () => {
    expect(result.selected.liability).toBeCloseTo(150_800, 6);
    expect(result.selected.tdsSoFar).toBe(210_000);
    expect(result.selected.futureTds).toBe(30_000);
    expect(result.selected.balance).toBeCloseTo(-89_200, 6);
    expect(result.selected.additionalPerMonth).toBe(0);
    expect(result.selected.requiredMonthlyTds).toBe(0);
  });
});

describe("job switch: settlement, joining bonus and a figure net of standard deduction", () => {
  // Previous 4,25,000 after ₹75,000 → gross 5,00,000, plus settlement 1,00,000.
  // Current 4,00,000 + bonus 2,00,000 + 3 × 1,00,000. Total 15,00,000 → taxable 14,25,000.
  // 20,000 + 40,000 + 15% × 2,25,000 = 93,750; × 1.04 = 97,500.
  const result = solve(
    input({
      previous: [
        prev({ salaryPaid: 425_000, salaryBasis: "afterNewStandardDeduction", settlement: 100_000, tds: 20_000, declared: true }),
      ],
      current: cur({ salaryPaid: 400_000, joiningBonus: 200_000, tdsSoFar: 30_000, monthlySalary: 100_000 }),
    }),
  );

  it("adds the deduction back before deducting it once", () => {
    expect(result.previousSalary).toBe(600_000);
    expect(result.grossSalary).toBe(1_500_000);
    expect(result.selected.liability).toBeCloseTo(97_500, 6);
  });

  it("models TDS from the declared figures", () => {
    // 97,500 − 20,000 − 30,000 = 47,500 over 3 months.
    expect(result.selected.futureTdsIsModelled).toBe(true);
    expect(result.selected.futureTds).toBeCloseTo(47_500, 6);
    expect(result.selected.balance).toBeCloseTo(0, 6);
    expect(result.selected.scenarios.asEntered.monthlyTds).toBeCloseTo(47_500 / 3, 6);
  });

  it("leaves 47,500 to pay if nothing is declared", () => {
    // Current salary alone 9,00,000 → taxable 8,25,000 → within rebate.
    expect(result.selected.scenarios.noneDeclared.employerTax).toBe(0);
    expect(result.selected.scenarios.noneDeclared.balance).toBeCloseTo(47_500, 6);
  });
});

describe("job switch: old regime with exemptions and capped deductions", () => {
  const value = input({
    regime: "old",
    previous: [prev({ end: "2026-09-30", salaryPaid: 600_000, exemptions: 100_000, tds: 30_000, declared: true })],
    current: cur({ start: "2026-10-01", salaryPaid: 300_000, tdsSoFar: 20_000, monthlySalary: 100_000, monthlyTds: 10_000 }),
    deductions: { section123: 200_000, professionalTax: 2_500, homeLoanInterest: 250_000, ownNps: 60_000, other: 25_000 },
  });
  const result = solve(value);

  it("applies exemptions, caps and one ₹50,000 standard deduction", () => {
    // Salary 11,00,000; claims 1,50,000 + 2,500 + 2,00,000 + 50,000 + 25,000 = 4,27,500.
    // Taxable 6,22,500 → 12,500 + 20% × 1,22,500 = 37,000; × 1.04 = 38,480.
    expect(result.selected.standardDeduction).toBe(50_000);
    expect(result.selected.deductions).toBe(427_500);
    expect(result.selected.taxableIncome).toBe(622_500);
    expect(result.selected.liability).toBeCloseTo(38_480, 6);
    expect(result.selected.balance).toBeCloseTo(38_480 - 80_000, 6);
  });

  it("ignores exemptions and old claims in the new regime column", () => {
    // 12,00,000 − 75,000 = 11,25,000 → within rebate.
    expect(result.regimes.new?.salaryIncome).toBe(1_200_000);
    expect(result.regimes.new?.liability).toBe(0);
  });
});

describe("job switch: rebate and marginal relief boundary", () => {
  it("is nil at ₹12,00,000 taxable", () => {
    const result = solve(evenSplit(637_500));
    expect(result.selected.taxableIncome).toBe(1_200_000);
    expect(result.selected.liability).toBe(0);
  });

  it("limits tax to the excess just above ₹12,00,000", () => {
    // Taxable 12,10,000: slab tax 61,500, limited to 10,000; × 1.04 = 10,400. Each alone is nil.
    const result = solve(evenSplit(642_500));
    expect(result.selected.liability).toBeCloseTo(10_400, 6);
    expect(result.selected.separate.taxTotal).toBe(0);
  });

  it("has no relief once slab tax is below the excess", () => {
    // Taxable 12,75,000: 60,000 + 15% × 75,000 = 71,250; × 1.04 = 74,100.
    expect(solve(evenSplit(675_000)).selected.liability).toBeCloseTo(74_100, 6);
  });

  it("handles the old-regime ₹5,00,000 rebate edge", () => {
    // 2 × 2,75,000 − 50,000 = 5,00,000 → nil. ₹100 more: 12,520 × 1.04 = 13,020.80.
    expect(solve(evenSplit(275_000, "old")).selected.liability).toBe(0);
    expect(solve(evenSplit(275_050, "old")).selected.liability).toBeCloseTo(13_020.8, 6);
  });

  it("has no monthly figure when payroll months are used up", () => {
    const result = solve(evenSplit(675_000));
    expect(result.remainingMonths).toBe(0);
    expect(result.selected.additionalPerMonth).toBeNull();
    expect(result.warnings.join(" ")).toContain("No payroll months are left");
  });
});

describe("job switch: rejected entries", () => {
  it("rejects overlapping employment, including a shared day", () => {
    expect(issueFields(input({ previous: [prev({ end: "2026-09-15" })] }))).toContain("cur-start");
    expect(issueFields(input({ previous: [prev({ end: "2026-09-01" })] }))).toContain("cur-start");
    expect(
      issueFields(input({ previous: [prev({ end: "2026-06-30" }), prev({ start: "2026-06-01", end: "2026-08-31" })] })),
    ).toContain("prev-1-start");
  });

  it("accepts a mid-month switch with no shared day", () => {
    expect(issueFields(input({ previous: [prev({ end: "2026-07-15" })], current: cur({ start: "2026-07-16" }) }))).toEqual([]);
  });

  it("rejects dates from another Tax Year", () => {
    expect(issueFields(input({ previous: [prev({ start: "2026-03-01" })] }))).toContain("prev-0-start");
    expect(issueFields(input({ previous: [prev({ end: "2027-04-01" })] }))).toContain("prev-0-end");
    expect(issueFields(input({ current: cur({ start: "2027-04-01" }) }))).toContain("cur-start");
  });

  it("rejects duplicate TDS entries", () => {
    const entry = { salaryPaid: 300_000, tds: 15_000 };
    expect(
      issueFields(
        input({ previous: [prev({ end: "2026-05-31", ...entry }), prev({ start: "2026-06-01", ...entry })] }),
      ),
    ).toContain("prev-1-tds");
    expect(
      issueFields(input({ previous: [prev(entry)], current: cur({ salaryPaid: 300_000, tdsSoFar: 15_000 }) })),
    ).toContain("cur-tds");
  });

  it("rejects TDS above pay, pay without a salary month and negative amounts", () => {
    expect(issueFields(input({ previous: [prev({ salaryPaid: 100, tds: 101 })] }))).toContain("prev-0-tds");
    expect(issueFields(input({ current: cur({ salaryPaid: 100, lastPaidMonth: null }) }))).toContain("cur-last-paid");
    expect(issueFields(input({ current: cur({ lastPaidMonth: 2 }) }))).toContain("cur-last-paid");
    expect(issueFields(input({ previous: [prev({ salaryPaid: -1 })] }))).toContain("prev-0-salary");
    const negative = parseJobSwitchForm({ ...EMPTY_FORM, otherIncome: "-5" });
    expect(negative.ok).toBe(false);
    if (!negative.ok) expect(negative.errors.otherIncome).toContain("cannot be negative");
  });

  it("blocks unsupported taxpayers", () => {
    expect(issueFields(input({ residency: "nonResident" }))).toContain("residency");
    expect(solve(input({ residency: "senior", regime: "old" })).regimes.old).not.toBeNull();
    expect(solve(input({ residency: "superSenior", regime: "old" })).regimes.old).not.toBeNull();
  });
});

describe("job switch: zero, very high and unsupported income", () => {
  it("returns zeros for an empty form", () => {
    expect(hasPayEntered(EMPTY_FORM)).toBe(false);
    const parsed = parseJobSwitchForm(EMPTY_FORM);
    if (!parsed.ok) throw new Error("empty form must parse");
    const result = solve(parsed.input);
    expect(result.combinedIncome).toBe(0);
    expect(result.selected.liability).toBe(0);
    expect(result.selected.balance).toBe(0);
    expect(result.selected.additionalPerMonth).toBe(0);
  });

  it("includes surcharge at very high income", () => {
    // Taxable 5,99,25,000: 3,00,000 up to 24L + 30% × 5,75,25,000 = 1,75,57,500.
    // 25% surcharge 43,89,375; cess 4% of 2,19,46,875 = 8,77,875 → 2,28,24,750.
    const result = solve(evenSplit(30_000_000));
    expect(result.selected.liability).toBeCloseTo(22_824_750, 4);
    expect(result.warnings.join(" ")).toContain("surcharge");
  });

  it("names income that is not included", () => {
    const result = solve(input({ unsupportedIncome: ["capitalGains", "crypto"] }));
    expect(result.warnings.join(" ")).toContain("Not included in these figures");
    expect(result.warnings.join(" ")).toContain("capital gains");
  });
});

describe("job switch: downloads", () => {
  const parsed = parseJobSwitchForm(EXAMPLE_FORM);
  if (!parsed.ok) throw new Error("example must parse");
  const result = solve(parsed.input);

  it("labels the checklist as a worksheet, not a form", () => {
    const text = buildChecklistText(parsed.input, result);
    expect(text).toContain("It is NOT Form 122, Form 130 or any official or filed form");
    expect(text).toContain("Estimated tax not covered by TDS: ₹1,05,300");
    const csv = buildChecklistCsv(parsed.input, result);
    expect(csv.split("\r\n")[0]).toBe('"section","item","value"');
    expect(csv).toContain('"Previous employer 1","TDS deducted","₹0"');
  });
});

describe("Form 122 worksheet", () => {
  it("leaves identity numbers blank and totals the salary parts", () => {
    const text = buildForm122Text(EXAMPLE_FORM122);
    expect(text).toContain("NOT THE OFFICIAL FORM 122");
    expect(text).toContain("PAN: ______");
    expect(text).toContain("Total of the three amounts above: ₹5,00,000");
    expect(form122Errors(EXAMPLE_FORM122)).toEqual({});
  });

  it("rejects negative amounts and other-year dates", () => {
    const errors = form122Errors({
      ...EXAMPLE_FORM122,
      employers: [{ ...EXAMPLE_FORM122.employers[0], tds: "-1", from: "2026-03-31" }],
    });
    expect(Object.keys(errors).sort()).toEqual(["emp-0-from", "emp-0-tds"]);
  });
});

describe("Form 124 checklist", () => {
  it("needs the landlord PAN only above ₹1,00,000", () => {
    expect(landlordPanRequired(0)).toBe(false);
    expect(landlordPanRequired(100_000)).toBe(false);
    expect(landlordPanRequired(100_001)).toBe(true);
  });

  it("uses the eight 50% cities", () => {
    expect(HRA_50_PERCENT_CITIES).toHaveLength(8);
    const text = buildForm124Text({ regime: "old", claims: ["hra"], ready: ["hra:0"], annualRent: 240_000, city: "Pune" });
    expect(text).toContain("City: Pune (50%");
    expect(text).toContain("[x] Rent agreement");
    expect(text).toContain("Landlord’s PAN (rent of ₹2,40,000");
  });

  it("lists what the new regime does not allow and no claim sections", () => {
    const text = buildForm124Text({ regime: "new", claims: ["hra"], ready: [], annualRent: null, city: "" });
    expect(text).toContain("Not allowed in the new regime:");
    expect(text).toContain("House rent allowance exemption");
    expect(text).not.toContain("Rent agreement");
  });
});
