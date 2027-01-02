import { describe, expect, it } from "vitest";
import { analyseNegotiation, NEGOTIATION_EXAMPLE_INPUT } from "@/lib/financial/negotiation/analysis";
import { buildNegotiationTemplates } from "@/lib/financial/negotiation/templates";
import { OFFER_REVIEW_COPY } from "@/lib/monetization/offer-review";
import {
  buildAnnualSummaryReport,
  buildAppraisalReport,
  buildJobSwitchTaxReport,
  buildNegotiationPackReport,
  buildOfferComparisonReport,
  buildPayslipReport,
  buildRelocationReport,
  buildResignationReport,
  buildSalaryBreakdownReport,
} from "@/lib/reports/builders";
import { PAID_CHECKOUT_NOTICE, REPORT_CATALOGUE } from "@/lib/reports/catalogue";
import { buildSampleReports } from "@/lib/reports/examples";
import { formatReportDate, formatReportValue, inr, type Report } from "@/lib/reports/model";

const meta = { reportDate: "2026-12-31" };
const noPf = { regime: "new", pfMode: "none", professionalTax: 2_400 } as const;

/** Raw value of a summary row. */
const summary = (report: Report, label: string) => report.summary.find((r) => r.label === label)?.value.value;
const cells = (report: Report, table: string, row: string) =>
  report.tables.find((t) => t.title === table)?.rows.find((r) => r.label === row)?.cells.map((c) => c.value);

describe("report model", () => {
  it("formats dates and rupees the Indian way", () => {
    expect(formatReportDate("2026-12-31")).toBe("31 December 2026");
    expect(() => formatReportDate("31/12/2026")).toThrow(RangeError);
    expect(() => formatReportDate("2026-13-01")).toThrow(RangeError);
    expect(formatReportValue(inr(2_600_000))).toBe("₹26,00,000");
    expect(formatReportValue(inr(0))).toBe("₹0");
    expect(formatReportValue(inr(-70_000))).toBe("−₹70,000");
  });
});

describe("salary reports", () => {
  // Hand computation as in negotiation.test.ts: CTC 26L → monthly 1,84,350; tax 3,35,400.
  it("builds a salary breakdown whose parts add back to CTC", () => {
    const report = buildSalaryBreakdownReport({ annualCtc: 2_600_000, ...noPf }, meta);
    expect(summary(report, "Monthly take-home (fixed pay)")).toBeCloseTo(184_350, 6);
    expect(summary(report, "Estimated income tax for the year")).toBeCloseTo(335_400, 6);
    const total = report.bars[0].bars.reduce((t, b) => t + b.value, 0);
    expect(total).toBeCloseTo(2_600_000, 4);
    expect(report.financialYear).toContain("2026–27");
    expect(report.calculationVersion).toContain("report-1.0");
    expect(report.supportContact).toContain("/contact");
    expect(report.limitations.length).toBeGreaterThan(0);
    expect(report.sources.length).toBeGreaterThan(0);
    expect(report.illustrative).toBe(false);
  });

  it("builds an appraisal comparison", () => {
    const report = buildAppraisalReport(
      { ...noPf, current: { annualCtc: 2_080_000 }, revised: { annualCtc: 2_600_000 } },
      meta
    );
    expect(summary(report, "CTC change")).toBeCloseTo(25, 6);
    expect(summary(report, "Monthly take-home change")).toBeCloseTo(31_276.667, 2);
  });

  it("separates highest CTC from highest take-home", () => {
    // A: 26L with 5.2L variable → monthly 1,52,413.33. B: 20.8L fixed → 1,53,073.33.
    const report = buildOfferComparisonReport(
      {
        ...noPf,
        offers: [
          { label: "A", annualCtc: 2_600_000, variableTarget: 520_000 },
          { label: "B", annualCtc: 2_080_000 },
        ],
      },
      meta
    );
    expect(summary(report, "Highest CTC")).toBe("A");
    expect(summary(report, "Highest monthly take-home")).toBe("B");
    expect(report.tables[0].columns).toEqual(["A", "B"]);
    expect(() => buildOfferComparisonReport({ ...noPf, offers: [{ label: "A", annualCtc: 1 }] }, meta)).toThrow();
  });

  it("rejects negative, zero and inconsistent amounts", () => {
    expect(() => buildSalaryBreakdownReport({ annualCtc: -1, ...noPf }, meta)).toThrow(RangeError);
    expect(() => buildSalaryBreakdownReport({ annualCtc: 0, ...noPf }, meta)).toThrow(RangeError);
    expect(() => buildSalaryBreakdownReport({ annualCtc: 100, variableTarget: 200, ...noPf }, meta)).toThrow(RangeError);
    expect(() => buildSalaryBreakdownReport({ annualCtc: 20_000_000_000, ...noPf }, meta)).toThrow(RangeError);
  });

  it("handles a very high salary", () => {
    const report = buildSalaryBreakdownReport({ annualCtc: 1_000_000_000, regime: "new" }, meta);
    expect(Number(summary(report, "Monthly take-home (fixed pay)"))).toBeGreaterThan(0);
  });
});

describe("job switch worksheet", () => {
  it("combines employers and deducts the standard deduction once", () => {
    // 20,75,000 − 75,000 = 20,00,000 → 2,00,000 + 4% = 2,08,000; TDS 50,000.
    const report = buildJobSwitchTaxReport(
      {
        regime: "new",
        employers: [
          { label: "Employer 1", salaryIncome: 1_000_000, tdsDeducted: 0 },
          { label: "Employer 2", salaryIncome: 1_075_000, tdsDeducted: 50_000 },
        ],
      },
      meta
    );
    expect(summary(report, "Estimated tax on combined income")).toBeCloseTo(208_000, 6);
    expect(summary(report, "Estimated tax still to be paid")).toBeCloseTo(158_000, 6);
  });

  it("shows excess TDS and rejects an empty worksheet", () => {
    const report = buildJobSwitchTaxReport(
      { regime: "new", employers: [{ label: "Only", salaryIncome: 500_000, tdsDeducted: 10_000 }] },
      meta
    );
    expect(summary(report, "Estimated excess TDS")).toBe(10_000);
    expect(() => buildJobSwitchTaxReport({ regime: "new", employers: [] }, meta)).toThrow(RangeError);
  });
});

describe("labelled-row reports", () => {
  it("explains a payslip and reconciles net pay", () => {
    const report = buildPayslipReport(
      {
        payPeriodLabel: "December 2026",
        earnings: [{ label: "Basic", amount: 100_000 }, { label: "HRA", amount: 50_000 }],
        deductions: [{ label: "PF", amount: 1_800 }, { label: "Professional tax", amount: 200 }],
        netPayOnSlip: 147_900,
      },
      meta
    );
    expect(summary(report, "Net pay (earnings less deductions)")).toBe(148_000);
    expect(summary(report, "Difference from net pay on slip")).toBe(-100);
    expect(() =>
      buildPayslipReport({ payPeriodLabel: "x", earnings: [{ label: "Basic", amount: -1 }], deductions: [] }, meta)
    ).toThrow(RangeError);
  });

  it("works out relocation surplus and recovery", () => {
    // Surplus 40,000 → 55,000; 50,000 / 15,000 = 3.3 → 4 months.
    const input = {
      currentLabel: "Current",
      proposedLabel: "New",
      currentMonthlyTakeHome: 100_000,
      proposedMonthlyTakeHome: 130_000,
      currentMonthlyCosts: [{ label: "Rent", amount: 60_000 }],
      proposedMonthlyCosts: [{ label: "Rent", amount: 75_000 }],
      oneOffCosts: [{ label: "Moving", amount: 50_000 }],
    };
    const report = buildRelocationReport(input, meta);
    expect(summary(report, "Change in monthly surplus")).toBe(15_000);
    expect(summary(report, "Time to recover moving costs")).toBe("4 months");
    expect(cells(report, "Monthly position", "Surplus")).toEqual([40_000, 55_000]);
    const worse = buildRelocationReport({ ...input, proposedMonthlyTakeHome: 100_000 }, meta);
    expect(summary(worse, "Time to recover moving costs")).toBe("Not recovered from monthly surplus");
  });

  it("shows resignation runway with and without the settlement", () => {
    const input = {
      availableFunds: [{ label: "Savings", amount: 200_000 }],
      monthlyExpenses: [{ label: "Living", amount: 50_000 }],
      settlementCredits: [{ label: "Leave", amount: 100_000 }],
      settlementDeductions: [{ label: "Notice", amount: 30_000 }],
    };
    const report = buildResignationReport(input, meta);
    expect(summary(report, "Estimated net settlement")).toBe(70_000);
    expect(summary(report, "Runway if settlement arrives")).toBe("5.4 months");
    expect(summary(report, "Runway before settlement arrives")).toBe("4 months");
    // Owing the employer reduces both figures.
    const owing = buildResignationReport({ ...input, settlementCredits: [] }, meta);
    expect(summary(owing, "Runway before settlement arrives")).toBe("3.4 months");
    expect(summary(buildResignationReport({ ...input, monthlyExpenses: [] }, meta), "Runway if settlement arrives")).toBe("n/a");
  });

  it("totals an annual summary", () => {
    const report = buildAnnualSummaryReport(
      {
        periodLabel: "2026",
        earnings: [{ label: "Salary", amount: 1_200_000 }],
        deductions: [{ label: "TDS", amount: 50_000 }, { label: "PF", amount: 21_600 }],
      },
      meta
    );
    expect(summary(report, "Net received")).toBe(1_128_400);
  });
});

describe("negotiation pack report", () => {
  it("carries the drafts, checklist and alternatives", () => {
    const outcome = analyseNegotiation(NEGOTIATION_EXAMPLE_INPUT);
    if (!outcome.ok) throw new Error("Example must be valid");
    const templates = buildNegotiationTemplates({
      currentCtc: 1_800_000,
      proposedCtc: 2_200_000,
      askCtc: 2_500_000,
      proposedVariablePercent: 15,
      offeredJoiningBonus: 0,
      suggestedBonusRequest: outcome.result.joiningBonus.suggestedRequest,
      relocationExpenses: 80_000,
      noticeDays: null,
      competingOfferCtc: null,
      mentionCompetingOffer: false,
      mentionCurrentCtc: false,
    });
    const report = buildNegotiationPackReport({ input: NEGOTIATION_EXAMPLE_INPUT, result: outcome.result, templates }, meta);
    expect(report.tables[0].columns).toEqual(["Current", "Offered", "Your ask"]);
    expect(report.documents).toHaveLength(4);
    expect(report.checklist).toEqual(templates.hrChecklist);
    expect(report.scenarios.length).toBeGreaterThan(0);
  });
});

describe("samples and catalogue", () => {
  it("labels every sample as fictional", () => {
    const samples = buildSampleReports("2026-12-31");
    expect(samples.map((r) => r.type)).toEqual([
      "salary-breakdown",
      "appraisal",
      "offer-comparison",
      "resignation-readiness",
      "payslip-explanation",
      "relocation",
      "job-switch-tax",
      "negotiation-pack",
      "annual-summary",
    ]);
    expect(samples.every((r) => r.illustrative)).toBe(true);
    // Runway: (4,50,000 + 1,05,000) / 70,000 and 4,50,000 / 70,000, rounded down to 1 dp.
    expect(samples[3].summary.map((row) => formatReportValue(row.value))).toEqual([
      "7.9 months",
      "6.4 months",
      "₹1,05,000",
    ]);
  });

  it("holds the proposed prices and says checkout is closed", () => {
    expect(REPORT_CATALOGUE.map((i) => i.priceInr)).toEqual([0, 99, 149, 249, 499, 999, null]);
    const review = REPORT_CATALOGUE.find((i) => i.id === "personalised-review");
    expect(review?.priceLabel).toBe(OFFER_REVIEW_COPY.pricePrimary);
    expect(PAID_CHECKOUT_NOTICE).toContain("not open");
    expect(REPORT_CATALOGUE.filter((i) => i.availability === "not-on-sale").map((i) => i.priceInr)).toEqual([99, 149, 249]);
  });
});
