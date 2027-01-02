/**
 * Fictional sample reports for /salary-reports, one per report template. Every
 * figure is invented for illustration; nothing here describes a real person,
 * employer or offer.
 */

import { analyseNegotiation, NEGOTIATION_EXAMPLE_INPUT } from "@/lib/financial/negotiation/analysis";
import { buildNegotiationTemplates } from "@/lib/financial/negotiation/templates";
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
} from "./builders";
import type { Report, ReportMeta } from "./model";

function sampleNegotiationPack(meta: ReportMeta): Report {
  const input = NEGOTIATION_EXAMPLE_INPUT;
  const outcome = analyseNegotiation(input);
  if (!outcome.ok) throw new Error("The negotiation example input is invalid.");
  const { result } = outcome;
  const templates = buildNegotiationTemplates({
    currentCtc: input.currentCtc,
    proposedCtc: input.proposedCtc,
    askCtc: result.ask.ctc,
    proposedVariablePercent: input.proposedVariablePercent,
    offeredJoiningBonus: input.joiningBonus,
    suggestedBonusRequest: result.joiningBonus.suggestedRequest,
    relocationExpenses: input.relocationExpenses,
    noticeDays: 60,
    competingOfferCtc: input.competingOfferCtc,
    mentionCompetingOffer: false,
    mentionCurrentCtc: false,
  });
  return buildNegotiationPackReport({ input, result, templates }, meta);
}

export function buildSampleReports(reportDate: string): Report[] {
  const meta: ReportMeta = { reportDate, illustrative: true };
  return [
    buildSalaryBreakdownReport({ annualCtc: 1_800_000, variableTarget: 180_000, regime: "new" }, meta),
    buildAppraisalReport(
      {
        regime: "new",
        current: { annualCtc: 1_400_000, variableTarget: 140_000 },
        revised: { annualCtc: 1_610_000, variableTarget: 161_000 },
      },
      meta
    ),
    buildOfferComparisonReport(
      {
        regime: "new",
        offers: [
          { label: "Offer A", annualCtc: 2_200_000, variableTarget: 330_000, joiningBonus: 100_000 },
          { label: "Offer B", annualCtc: 2_100_000, variableTarget: 105_000 },
        ],
      },
      meta
    ),
    buildResignationReport(
      {
        availableFunds: [{ label: "Savings set aside", amount: 450_000 }],
        monthlyExpenses: [
          { label: "Rent", amount: 30_000 },
          { label: "Household and bills", amount: 25_000 },
          { label: "Loan EMI", amount: 15_000 },
        ],
        settlementCredits: [
          { label: "Salary for last month", amount: 110_000 },
          { label: "Leave encashment", amount: 40_000 },
        ],
        settlementDeductions: [{ label: "Notice period shortfall", amount: 45_000 }],
      },
      meta
    ),
    buildPayslipReport(
      {
        payPeriodLabel: "December 2026",
        earnings: [
          { label: "Basic", amount: 60_000, explanation: "Fixed pay that PF and gratuity are usually worked out from." },
          { label: "House rent allowance", amount: 30_000, explanation: "Allowance towards rent." },
          { label: "Special allowance", amount: 35_000, explanation: "The balancing part of fixed pay." },
        ],
        deductions: [
          { label: "Employee PF", amount: 1_800, explanation: "Your contribution to your EPF account." },
          { label: "Professional tax", amount: 200, explanation: "A state levy; the amount depends on the state." },
          { label: "TDS", amount: 9_500, explanation: "Income tax deducted for the month." },
        ],
        netPayOnSlip: 113_500,
      },
      meta
    ),
    buildRelocationReport(
      {
        currentLabel: "Current city",
        proposedLabel: "New city",
        currentMonthlyTakeHome: 100_000,
        proposedMonthlyTakeHome: 125_000,
        currentMonthlyCosts: [
          { label: "Rent", amount: 22_000 },
          { label: "Food and household", amount: 18_000 },
          { label: "Commute", amount: 4_000 },
        ],
        proposedMonthlyCosts: [
          { label: "Rent", amount: 35_000 },
          { label: "Food and household", amount: 20_000 },
          { label: "Commute", amount: 6_000 },
        ],
        oneOffCosts: [
          { label: "Packers and travel", amount: 40_000 },
          { label: "Brokerage", amount: 35_000 },
        ],
      },
      meta
    ),
    buildJobSwitchTaxReport(
      {
        regime: "new",
        employers: [
          { label: "Previous employer", salaryIncome: 900_000, tdsDeducted: 20_000 },
          { label: "Current employer", salaryIncome: 1_100_000, tdsDeducted: 60_000 },
        ],
        otherIncome: 20_000,
      },
      meta
    ),
    sampleNegotiationPack(meta),
    buildAnnualSummaryReport(
      {
        periodLabel: "April to December 2026",
        earnings: [
          { label: "Fixed salary (nine months)", amount: 1_080_000 },
          { label: "Variable pay received", amount: 90_000 },
        ],
        deductions: [
          { label: "TDS", amount: 75_000 },
          { label: "Employee PF", amount: 16_200 },
          { label: "Professional tax", amount: 1_800 },
        ],
      },
      meta
    ),
  ];
}
