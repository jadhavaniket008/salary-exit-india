/**
 * Regenerate the committed sample PDFs:
 *
 *   npx tsx docs/salaryexit-v2/samples/generate.ts
 *
 * Every input is fictional. Then review the pages with:
 *
 *   node docs/salaryexit-v2/samples/render-pages.mjs docs/salaryexit-v2/samples <out-folder> --sheet
 */

import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyseNegotiation, type NegotiationInput, NEGOTIATION_EXAMPLE_INPUT } from "@/lib/financial/negotiation/analysis";
import { buildNegotiationTemplates } from "@/lib/financial/negotiation/templates";
import {
  buildNegotiationPackReport,
  buildOfferComparisonReport,
  buildPayslipReport,
  buildRelocationReport,
  buildSalaryBreakdownReport,
} from "@/lib/reports/builders";
import { buildSampleReports } from "@/lib/reports/examples";
import type { Report, ReportMeta } from "@/lib/reports/model";
import { renderReportPdf } from "@/lib/reports/pdf";

const REPORT_DATE = "2026-12-31";
const meta: ReportMeta = { reportDate: REPORT_DATE, illustrative: true };
const out = path.dirname(fileURLToPath(import.meta.url));

/** Paid-catalogue products, with fuller fictional inputs than the on-page samples. */
function productSamples(): [string, Report][] {
  const input: NegotiationInput = {
    ...NEGOTIATION_EXAMPLE_INPUT,
    regime: "old",
    joiningBonus: 150_000,
    competingOfferCtc: 2_350_000,
  };
  const outcome = analyseNegotiation(input);
  if (!outcome.ok) throw new Error(JSON.stringify(outcome.errors));
  const templates = buildNegotiationTemplates({
    currentCtc: input.currentCtc,
    proposedCtc: input.proposedCtc,
    askCtc: outcome.result.ask.ctc,
    proposedVariablePercent: input.proposedVariablePercent,
    offeredJoiningBonus: input.joiningBonus,
    suggestedBonusRequest: outcome.result.joiningBonus.suggestedRequest,
    relocationExpenses: input.relocationExpenses,
    noticeDays: 90,
    competingOfferCtc: input.competingOfferCtc,
    mentionCompetingOffer: true,
    mentionCurrentCtc: true,
  });
  return [
    [
      "product-salary-report",
      buildSalaryBreakdownReport(
        { annualCtc: 2_400_000, variableTarget: 240_000, basicAnnual: 1_000_000, regime: "old", pfMode: "full-basic", professionalTax: 2_400 },
        meta
      ),
    ],
    [
      "product-offer-report",
      buildOfferComparisonReport(
        {
          regime: "new",
          offers: [
            { label: "Fictional Offer A", annualCtc: 3_000_000, variableTarget: 600_000, joiningBonus: 200_000 },
            { label: "Fictional Offer B", annualCtc: 2_700_000, variableTarget: 135_000 },
            { label: "Fictional Offer C", annualCtc: 2_850_000, variableTarget: 285_000, joiningBonus: 50_000 },
          ],
        },
        meta
      ),
    ],
    ["product-negotiation-pack", buildNegotiationPackReport({ input, result: outcome.result, templates }, meta)],
  ];
}

/** Layout stress cases. */
function stressSamples(): [string, Report][] {
  const huge = 10_000_000_000; // MAX_AMOUNT
  const long =
    "A deliberately very long fictional component label that keeps going to force wrapping inside the first column of the table and beyond";
  const unbroken = "UnbrokenFictionalIdentifier".repeat(8);
  const lines = Array.from({ length: 45 }, (_, index) => ({
    label: index % 7 === 0 ? `${index + 1}. ${long}` : `${index + 1}. Allowance line`,
    amount: index % 5 === 0 ? huge : 1_000 + index,
    explanation: index % 4 === 0 ? `${long}. ${long}.` : "Short note.",
  }));
  return [
    [
      "stress-long-payslip",
      buildPayslipReport(
        {
          payPeriodLabel: unbroken,
          earnings: lines,
          deductions: lines.slice(0, 12),
          netPayOnSlip: 0,
        },
        meta
      ),
    ],
    [
      "stress-huge-values",
      buildOfferComparisonReport(
        {
          regime: "new",
          offers: [
            { label: `Offer ${long}`, annualCtc: huge, variableTarget: huge / 2, joiningBonus: huge },
            { label: unbroken.slice(0, 60), annualCtc: huge, joiningBonus: huge },
            { label: "Offer C", annualCtc: 100, joiningBonus: 0 },
          ],
        },
        meta
      ),
    ],
    [
      "stress-unsupported-text",
      buildRelocationReport(
        {
          currentLabel: "पुणे (Pune)",
          proposedLabel: "Zürich 🏔️",
          currentMonthlyTakeHome: 100_000,
          proposedMonthlyTakeHome: 90_000,
          currentMonthlyCosts: [{ label: "किराया / Rent", amount: 30_000 }],
          proposedMonthlyCosts: [{ label: "Rent 🏠 → new flat", amount: 45_000 }],
          oneOffCosts: [{ label: "Ελληνικά, Русский, café", amount: 10_000 }],
        },
        meta
      ),
    ],
  ];
}

async function main() {
  const all: [string, Report][] = [
    ...buildSampleReports(REPORT_DATE).map((report): [string, Report] => [`template-${report.type}`, report]),
    ...productSamples(),
    ...stressSamples(),
  ];
  for (const [name, report] of all) {
    const bytes = await renderReportPdf(report);
    writeFileSync(path.join(out, `${name}.pdf`), bytes);
    console.log(`${name}.pdf ${(bytes.length / 1024).toFixed(1)} KB`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
