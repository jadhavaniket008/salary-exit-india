import { describe, expect, it } from "vitest";

import {
  EMPTY_GOV_FORM,
  EMPTY_SCENARIO_FORM,
  EMPTY_UPS_FORM,
  EXAMPLE_GOV_FORM,
  parseGovForm,
  parseScenarioForm,
  parseUpsForm,
  type GovFormValues,
} from "@/lib/financial/government/form";
import {
  PAY_LEVELS,
  PAY_MATRIX,
  cellPay,
  entryPay,
  findCell,
  isLevelOfficial,
} from "@/lib/financial/government/pay-matrix";
import {
  hraPercentFor,
  suggestedCgegisGroup,
  suggestedCghs,
  suggestedTransportAllowance,
} from "@/lib/financial/government/rates";
import {
  computeGovernmentSalary,
  computeHypotheticalScenario,
  dearnessAllowance,
} from "@/lib/financial/government/salary";
import { governmentShareCard, governmentShareCardWithAmounts } from "@/lib/financial/government/share";
import { computeUpsPayout, type UpsInput } from "@/lib/financial/government/ups";

function inputFor(patch: Partial<GovFormValues>) {
  const { value, errors } = parseGovForm({ ...EXAMPLE_GOV_FORM, ...patch });
  if (!value) throw new Error(JSON.stringify(errors));
  return value;
}

const salaryFor = (patch: Partial<GovFormValues> = {}) => computeGovernmentSalary(inputFor(patch));

describe("7th CPC pay matrix", () => {
  // Read by eye from the rendered pages 30–31 of the official G.S.R. 721(E) PDF
  // (Level 13 from the 2017 amendment copy), independently of the extraction.
  it("has the register's entry cell for every level", () => {
    expect(PAY_LEVELS.map(entryPay)).toEqual([
      18_000, 19_900, 21_700, 25_500, 29_200, 35_400, 44_900, 47_600, 53_100, 56_100,
      67_700, 78_800, 123_100, 131_100, 144_200, 182_200, 205_400, 225_000, 250_000,
    ]);
  });

  it("matches row 12 of the official table across levels", () => {
    const official = PAY_LEVELS.slice(0, 16).filter(isLevelOfficial);
    expect(official.map((level) => cellPay(level, 12))).toEqual([
      24_900, 27_600, 30_200, 35_300, 40_400, 49_000, 62_200, 66_000, 73_400, 77_700,
      93_800, 109_100, 181_500, 199_600, null, // Level 15 has only 8 cells
    ]);
  });

  it("matches row 40 of Levels 1–10", () => {
    expect(PAY_LEVELS.slice(0, 10).map((level) => cellPay(level, 40))).toEqual([
      56_900, 63_200, 69_100, 81_100, 92_300, 112_400, 142_400, 151_100, 167_800, 177_500,
    ]);
  });

  it("has the right column lengths and last cells", () => {
    expect(PAY_LEVELS.map((level) => PAY_MATRIX[level].length)).toEqual([
      40, 40, 40, 40, 40, 40, 40, 40, 40, 40, 39, 34, 20, 18, 15, 8, 4, 1, 1,
    ]);
    expect(["11", "12", "13", "13A", "14", "15", "16"].map((l) => PAY_MATRIX[l as "11"].at(-1))).toEqual([
      208_700, 209_200, 215_900, 216_600, 218_200, 224_100, 224_400,
    ]);
  });

  it("reproduces the official increment and promotion illustrations (rules 9 and 13)", () => {
    expect(findCell("4", 32_300)).toBe(9);
    expect(cellPay("4", 10)).toBe(33_300);
    expect(cellPay("4", 5)).toBe(28_700);
    expect(cellPay("4", 6)).toBe(29_600);
    expect(cellPay("5", 2)).toBe(30_100);
  });

  it("rises strictly down every column and marks only Level 13 unconfirmed", () => {
    for (const level of PAY_LEVELS) {
      const cells = PAY_MATRIX[level];
      expect(cells.every((pay, i) => i === 0 || pay > cells[i - 1])).toBe(true);
    }
    expect(PAY_LEVELS.filter((level) => !isLevelOfficial(level))).toEqual(["13"]);
  });

  it("returns null outside a column", () => {
    expect(cellPay("18", 2)).toBeNull();
    expect(cellPay("1", 0)).toBeNull();
    expect(cellPay("1", 1.5)).toBeNull();
    expect(findCell("1", 18_001)).toBeNull();
  });
});

describe("allowance rates", () => {
  it("steps HRA rates at DA above 25% and above 50%", () => {
    expect([25, 26, 50, 51].map((da) => hraPercentFor("X", da))).toEqual([24, 27, 27, 30]);
    expect([hraPercentFor("Y", 0), hraPercentFor("Y", 63), hraPercentFor("Z", 40)]).toEqual([16, 20, 9]);
  });

  it("applies the Levels 1–2 transport upgrade exactly at ₹24,200", () => {
    expect(suggestedTransportAllowance("1", 24_199, "listed")).toEqual({ amount: 1_350, confirmed: false });
    expect(suggestedTransportAllowance("1", 24_200, "listed")).toEqual({ amount: 3_600, confirmed: true });
    expect(suggestedTransportAllowance("2", 30_000, "other")).toEqual({ amount: 1_800, confirmed: true });
    expect(suggestedTransportAllowance("8", 47_600, "other").amount).toBe(1_800);
    expect(suggestedTransportAllowance("13A", 131_100, "listed").amount).toBe(7_200);
  });

  it("maps CGHS and CGEGIS at the level boundaries", () => {
    expect(["5", "6", "7", "11", "12"].map((l) => suggestedCghs(l as "5"))).toEqual([250, 450, 650, 650, 1_000]);
    expect(["5", "6", "9", "10"].map((l) => suggestedCgegisGroup(l as "5"))).toEqual(["C", "B", "B", "A"]);
  });

  it("rounds DA fractions of 50 paise and above upwards", () => {
    expect(dearnessAllowance(1_350, 63)).toBe(851); // 850.50
    expect(dearnessAllowance(900, 63)).toBe(567);
    expect(dearnessAllowance(35_400, 63)).toBe(22_302);
  });
});

describe("monthly salary", () => {
  it("computes Level 6 entry pay in an X city (NPS, new regime)", () => {
    // DA 63% of 35,400 = 22,302; HRA 30% = 10,620; TA 3,600 + DA 2,268
    // gross = 74,190. NPS 10% of 57,702 = 5,770; Government 14% = 8,078
    // annual 8,90,280 − 75,000 = 8,15,280 ≤ 12L → rebate → tax 0
    // take-home = 74,190 − 5,770 − 450 − 60 = 67,910
    const r = salaryFor();
    expect([r.da, r.hra, r.transportBase, r.transportDa, r.gross]).toEqual([22_302, 10_620, 3_600, 2_268, 74_190]);
    expect([r.employeePension, r.governmentPension, r.cghs, r.cgegis, r.monthlyTax]).toEqual([5_770, 8_078, 450, 60, 0]);
    expect(r.takeHome).toBe(67_910);
    expect(r.annual.takeHome).toBe(814_920);
  });

  it("computes Level 10 entry pay with tax payable", () => {
    // DA 35,343; HRA 16,830; TA 7,200 + 4,536; gross 1,20,009
    // NPS 10% of 91,443 = 9,144; CGHS 650; CGEGIS 120
    // taxable 14,40,108 − 75,000 = 13,65,108
    // tax 20,000 + 40,000 + 15% × 1,65,108 = 84,766.20; + 4% = 88,156.848
    const r = salaryFor({ level: "10" });
    expect(r.gross).toBe(120_009);
    expect(r.annual.taxableIncome).toBe(1_365_108);
    expect(r.annual.tax).toBeCloseTo(88_156.848, 3);
    expect(r.takeHome).toBeCloseTo(120_009 - 9_144 - 650 - 120 - 88_156.848 / 12, 3);
  });

  it("applies old-regime HRA, NPS and professional tax deductions", () => {
    // HRA exemption = min(1,27,440; 2,40,000 − 69,242.40; 50% × 6,92,424) = 1,27,440
    // NPS own = min(69,240, 50,000); PT 2,400
    // taxable 8,90,280 − 50,000 − 1,27,440 − 50,000 − 2,400 = 6,60,440
    // tax 12,500 + 20% × 1,60,440 = 44,588; + 4% = 46,371.52
    const r = salaryFor({ regime: "old", monthlyRent: "20,000", rentInHalfSalaryCity: true, professionalTax: "200" });
    expect(r.annual.hraExemption).toBeCloseTo(127_440, 6);
    expect(r.annual.taxableIncome).toBeCloseTo(660_440, 6);
    expect(r.annual.tax).toBeCloseTo(46_371.52, 2);
  });

  it("applies HRA minimums for low pay", () => {
    // Level 1, Y city: 20% of 18,000 = 3,600 (equals the minimum); TA other 900 + 567
    const y = salaryFor({ level: "1", cityClass: "Y" });
    expect([y.hra, y.transportBase, y.gross]).toEqual([3_600, 900, 18_000 + 11_340 + 3_600 + 900 + 567]);
    // Custom DA 40% → 27% of 18,000 = 4,860 → X minimum 5,400
    const x = salaryFor({ level: "1", daChoice: "custom", customDa: "40" });
    expect([x.hraPercent, x.hra, x.hraAtMinimum]).toEqual([27, 5_400, true]);
    expect(salaryFor({ level: "1", cityClass: "Z" }).hra).toBe(1_800);
  });

  it("handles superseded DA, government quarters and no transport allowance", () => {
    expect(salaryFor({ daChoice: "2026-01" }).da).toBe(21_240); // 60% of 35,400
    const r = salaryFor({ governmentAccommodation: true, transport: "none" });
    expect([r.hra, r.transportBase, r.transportDa, r.gross]).toEqual([0, 0, 0, 57_702]);
  });

  it("uses UPS matching 10% plus an estimated 8.5% pool without changing the deduction", () => {
    const r = salaryFor({ pensionScheme: "ups" });
    expect([r.employeePension, r.governmentPension, r.poolContribution]).toEqual([5_770, 5_770, 4_905]); // 4,904.67
    expect(r.takeHome).toBe(67_910);
    expect(salaryFor({ pensionScheme: "none" }).takeHome).toBe(67_910 + 5_770);
  });

  it("lets the user override unconfirmed rates and add deductions", () => {
    const r = salaryFor({ transportOverride: "0", cghsOverride: "650", cgegisOverride: "30", otherDeductions: "1000" });
    expect([r.transportBase, r.cghs, r.cgegis, r.transportConfirmed]).toEqual([0, 650, 30, false]);
    // gross 74,190 − 5,868 = 68,322; less 5,770 + 650 + 30 + 1,000
    expect(r.takeHome).toBe(60_872);
    expect(salaryFor({ cghsMember: false, cgegisChoice: "none" }).takeHome).toBe(67_910 + 510);
  });

  it("stays finite for very high pay and taxes employer contribution above ₹7.5 lakh", () => {
    // basic 10,00,000; DA 6,30,000; NPS 14% = 2,28,200 a month → 27,38,400 − 7,50,000
    const r = salaryFor({ level: "18", paySource: "custom", customBasic: "10,00,000" });
    expect(r.annual.taxablePerquisite).toBe(1_988_400);
    expect(Number.isFinite(r.takeHome)).toBe(true);
    expect(r.takeHome).toBeGreaterThan(0);
  });
});

describe("form validation", () => {
  it("returns no result and no errors before a level is chosen", () => {
    expect(parseGovForm(EMPTY_GOV_FORM)).toEqual({ value: null, errors: {} });
  });

  it("rejects negative, zero, non-numeric and oversized basic pay", () => {
    for (const customBasic of ["-5", "0", "abc", "99999999999"]) {
      const parsed = parseGovForm({ ...EXAMPLE_GOV_FORM, paySource: "custom", customBasic });
      expect(parsed.value).toBeNull();
      expect(parsed.errors.customBasic).toBeTruthy();
    }
  });

  it("rejects negative optional amounts and a cell the level does not have", () => {
    for (const key of ["transportOverride", "cghsOverride", "cgegisOverride", "otherAllowances", "professionalTax", "otherDeductions"] as const) {
      expect(parseGovForm({ ...EXAMPLE_GOV_FORM, [key]: "-1" }).errors[key]).toBeTruthy();
    }
    expect(parseGovForm({ ...EXAMPLE_GOV_FORM, level: "18", cell: "2" }).errors.cell).toBeTruthy();
  });
});

describe("8th CPC hypothetical", () => {
  it("never prefills a fitment factor", () => {
    expect(EMPTY_SCENARIO_FORM.fitmentFactor).toBe("");
    expect(parseScenarioForm(EMPTY_SCENARIO_FORM).value).toBeNull();
  });

  it("rejects factors below 1, negative values and above 10", () => {
    for (const fitmentFactor of ["0", "-2", "0.9", "11"]) {
      expect(parseScenarioForm({ ...EMPTY_SCENARIO_FORM, fitmentFactor }).errors.fitmentFactor).toBeTruthy();
    }
  });

  it("is driven by the typed factor", () => {
    // 35,400 × 2 = 70,800; DA 0 → HRA 24% = 16,992; TA 3,600; gross 91,392
    // NPS 7,080; CGHS 450; CGEGIS 60; taxable 10,21,704 → rebate → take-home 83,802
    const { current, hypothetical } = computeHypotheticalScenario(inputFor({}), {
      fitmentFactor: 2,
      daPercent: 0,
      hraPercent: null,
    });
    expect(current.takeHome).toBe(67_910);
    expect([hypothetical.basicPay, hypothetical.da, hypothetical.hra, hypothetical.gross]).toEqual([70_800, 0, 16_992, 91_392]);
    expect(hypothetical.takeHome).toBe(83_802);
  });

  it("uses a typed HRA rate without the 7th CPC minimum", () => {
    const { hypothetical } = computeHypotheticalScenario(inputFor({ level: "1" }), {
      fitmentFactor: 1,
      daPercent: 0,
      hraPercent: 10,
    });
    expect(hypothetical.hra).toBe(1_800);
    const none = computeHypotheticalScenario(inputFor({ level: "1" }), { fitmentFactor: 1, daPercent: 0, hraPercent: 0 });
    expect(none.hypothetical.hra).toBe(0);
  });
});

describe("UPS assured payout", () => {
  const base: UpsInput = {
    averageBasicPay: 45_000,
    qualifyingMonths: 300,
    exit: "superannuation",
    benchmarkCorpusPercent: 100,
    finalBasicPay: 45_000,
    finalDaPercent: 53,
  };
  const payout = (patch: Partial<UpsInput> = {}) => {
    const result = computeUpsPayout({ ...base, ...patch });
    if (!result.eligible) throw new Error(result.reason);
    return result;
  };

  // Expected values are the illustrations in the 24 January 2025 notification.
  it("matches official scenarios 1, 2, 3 and 3(a)", () => {
    expect(payout().monthlyPayout).toBe(22_500);
    expect(payout({ qualifyingMonths: 180 }).monthlyPayout).toBe(13_500);
    expect(payout({ qualifyingMonths: 120 })).toMatchObject({ formulaPayout: 9_000, minimumApplied: true, monthlyPayout: 10_000 });
    expect(payout({ qualifyingMonths: 120, benchmarkCorpusPercent: 88 }).monthlyPayout).toBeCloseTo(8_800, 6);
  });

  it("matches the corpus-shortfall illustrations and ignores excess corpus", () => {
    expect(payout({ benchmarkCorpusPercent: 90 }).monthlyPayout).toBeCloseTo(20_250, 6);
    expect(payout({ benchmarkCorpusPercent: 80 }).monthlyPayout).toBeCloseTo(18_000, 6);
    expect(payout({ benchmarkCorpusPercent: 95 }).monthlyPayout).toBeCloseTo(21_375, 6);
    expect(payout({ benchmarkCorpusPercent: 110 }).monthlyPayout).toBe(22_500);
  });

  it("matches the official lump-sum table and pays 60% to family", () => {
    expect([120, 180, 240, 300, 360, 420].map((m) => payout({ qualifyingMonths: m }).lumpSum)).toEqual([
      137_700, 206_550, 275_400, 344_250, 413_100, 481_950,
    ]);
    expect(payout().familyPayout).toBeCloseTo(13_500, 6);
    expect(payout({ qualifyingMonths: 420 }).monthlyPayout).toBe(22_500);
    expect(payout({ qualifyingMonths: 125 }).completedSixMonths).toBe(20);
  });

  it("enforces eligibility boundaries", () => {
    expect(computeUpsPayout({ ...base, qualifyingMonths: 119 }).eligible).toBe(false);
    expect(computeUpsPayout({ ...base, qualifyingMonths: 0 }).eligible).toBe(false);
    expect(computeUpsPayout({ ...base, exit: "voluntary", qualifyingMonths: 299 }).eligible).toBe(false);
    expect(computeUpsPayout({ ...base, exit: "resignation" }).eligible).toBe(false);
    expect(payout({ exit: "voluntary" }).startsAtSuperannuationDate).toBe(true);
  });

  it("parses years and months and rejects invalid service or pay", () => {
    const ok = parseUpsForm({ ...EMPTY_UPS_FORM, averageBasicPay: "45,000", years: "10", months: "5" });
    expect(ok.value).toMatchObject({ qualifyingMonths: 125, finalBasicPay: 45_000, finalDaPercent: 63 });
    expect(parseUpsForm(EMPTY_UPS_FORM)).toEqual({ value: null, errors: {} });
    for (const patch of [{ averageBasicPay: "-1" }, { years: "-1" }, { months: "12" }, { years: "2.5" }]) {
      const parsed = parseUpsForm({ ...EMPTY_UPS_FORM, averageBasicPay: "45000", years: "25", ...patch });
      expect(parsed.value).toBeNull();
      expect(Object.keys(parsed.errors).length).toBeGreaterThan(0);
    }
  });
});

describe("share cards", () => {
  it("keeps amounts, level and city off the default card", () => {
    const result = salaryFor();
    const text = JSON.stringify(governmentShareCard(result));
    expect(text).not.toMatch(/₹|\d{3,}|Level|Delhi|Government servant|Central/);
    expect(governmentShareCard(result).primaryValue).toBe("92%"); // 67,910 / 74,190 = 91.54%
    expect(governmentShareCardWithAmounts(result).primaryValue).toContain("67,910");
  });
});
