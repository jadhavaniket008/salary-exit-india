import { PayslipAnalyserClient } from "@/components/payslip/PayslipAnalyserClient";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { PF_OFFICIAL_SOURCE } from "@/lib/config/pf";
import { formatInr } from "@/lib/format-inr";
import { analysePayslip } from "@/lib/financial/payslip/analyse";
import { EXAMPLE_CURRENT_PAYSLIP } from "@/lib/financial/payslip/form";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("payslipAnalyser");

const FAQ = [
  {
    question: "Is my payslip uploaded anywhere?",
    answer:
      "No. Typed values, pasted text, PDFs and scans are all processed in your browser. The file, its password and the page pictures are dropped after reading, and payslip values are not saved or sent to analytics.",
  },
  {
    question: "Can I upload a PDF or a photo of my payslip?",
    answer:
      "You can upload a PDF of up to 5 MB and 6 pages, including a password-protected one. A scanned PDF can be read with on-device OCR if you ask for it (English, first 3 pages). Photo and image files are not supported.",
  },
  {
    question: "Why is my bank credit different from net pay?",
    answer:
      "Common reasons are reimbursements paid with salary, a recovery or advance adjusted outside the payslip, or part of the pay being held. Ask payroll for the reconciliation.",
  },
  {
    question: "Should employer PF reduce my take-home?",
    answer:
      "Employer PF is usually part of CTC but outside monthly gross pay. If your payslip adds it to gross and then deducts it, the two cancel. If it is deducted without being in gross, ask HR why.",
  },
];

export default function PayslipAnalyserPage() {
  const example = analysePayslip(EXAMPLE_CURRENT_PAYSLIP, {
    period: "from-oct-2026",
    employerPfListedAsDeduction: false,
  });

  return (
    <ToolPageShell
      toolId="payslipAnalyser"
      ruleLabel="Tax Year 2026–27 · EPF ceiling from 17 September 2026"
      faq={FAQ}
      sources={[
        { label: "Government of India (PIB): EPF wage ceiling revision", url: PF_OFFICIAL_SOURCE, note: "Official" },
      ]}
      content={
        <>
          <section aria-labelledby="payslip-example-heading" className="space-y-2">
            <h2 id="payslip-example-heading" className="text-lg font-semibold text-foreground">
              Illustrative worked example
            </h2>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              A fictional payslip has Basic {formatInr(EXAMPLE_CURRENT_PAYSLIP.basic ?? 0)}, HRA{" "}
              {formatInr(EXAMPLE_CURRENT_PAYSLIP.hra ?? 0)}, special allowance{" "}
              {formatInr(EXAMPLE_CURRENT_PAYSLIP.specialAllowance ?? 0)} and arrears{" "}
              {formatInr(EXAMPLE_CURRENT_PAYSLIP.arrears ?? 0)}. Earnings add to{" "}
              {formatInr(example.gross.earningsTotal)}. PF, professional tax and TDS total{" "}
              {formatInr(example.net.deductionsTotal)}, leaving {formatInr(example.net.computedNet)}.
            </p>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              Arrears are one-time, so the recurring gross is {formatInr(example.recurringMonthly)} a month, or{" "}
              {formatInr(example.annualisedRecurringGross)} over a full year. PF of{" "}
              {formatInr(example.pf.entered)} matches 12% of the {formatInr(example.pf.ceiling)} wage ceiling; on full
              Basic it would be {formatInr(example.pf.expectedOnFullWage)}.
            </p>
          </section>
          <section aria-labelledby="payslip-method-heading" className="space-y-2">
            <h2 id="payslip-method-heading" className="text-lg font-semibold text-foreground">
              How the checks work, and their limits
            </h2>
            <ul className="list-inside list-disc space-y-1 text-sm leading-relaxed text-foreground-secondary">
              <li>Earning lines are added and compared with the printed gross pay.</li>
              <li>Gross pay less PF, professional tax, TDS, loss of pay and other deductions is compared with net pay.</li>
              <li>PF is compared with 12% of capped and of full Basic + DA. Other rates and PF wage definitions exist.</li>
              <li>The annual figure is this month’s recurring pay × 12. It ignores increments, variable pay and unpaid days.</li>
              <li>TDS is not recalculated here: it depends on your whole year, regime and declarations.</li>
              <li>
                Reading uses common English label names and column headings, and can miss or misread lines. Unusual
                abbreviations and tables with labels across the top are often not read at all. Check each value.
              </li>
              <li>
                Each value read is marked high confidence, please check, or low confidence. Low-confidence values must be
                ticked or corrected, and nothing is calculated until you confirm.
              </li>
              <li>
                Year-to-date and rate columns are skipped only when their headings can be recognised. Without headings,
                the first amount is used and flagged.
              </li>
              <li>
                OCR of scans often misreads digits, commas and faint print. It is English only and reads up to 3 pages.
                Handwriting is not supported.
              </li>
              <li>Scripts, forms logic and attachments inside a PDF are not run or opened.</li>
              <li>
                Identifier masking covers common patterns, not names or addresses. The file itself stays on your device.
              </li>
            </ul>
          </section>
        </>
      }
    >
      <PayslipAnalyserClient />
    </ToolPageShell>
  );
}
