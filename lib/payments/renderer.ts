/**
 * The PDF renderer is injected. Server only.
 * Sales still stay closed unless the paid-reports flag, database and secrets are set.
 */

import { formatReportDate, formatReportValue, type Report } from "@/lib/reports/model";

export type ReportRenderer = (report: Report) => Promise<Uint8Array>;

export async function loadReportRenderer(): Promise<ReportRenderer | null> {
  const { renderReportPdf } = await import("@/lib/reports/pdf");
  return renderReportPdf;
}

/**
 * A plain placeholder PDF used only by the local simulator while no renderer is
 * wired. It is labelled as a test document and is never used for Razorpay.
 */
export const renderPlainTestPdf: ReportRenderer = async (report) => {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  // The built-in font has no rupee sign or typographic punctuation.
  const plain = (value: string) =>
    value
      .replace(/₹/g, "Rs ")
      .replace(/−/g, "-")
      .replace(/[^\x20-\x7e]/g, "-")
      .slice(0, 95);
  const rows = [
    "TEST DOCUMENT - local payment simulator, not the product",
    report.title,
    formatReportDate(report.reportDate),
    ...report.summary.map((row) => `${row.label}: ${formatReportValue(row.value)}`),
    "Estimates only. Not tax or legal advice.",
  ];
  const page = document.addPage([595, 842]);
  rows.forEach((row, i) => page.drawText(plain(row), { x: 50, y: 780 - i * 22, size: 11, font }));
  return document.save();
};
