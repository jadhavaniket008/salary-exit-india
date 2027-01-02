import type { Report } from "./model";

/** Download name. Built only from the template and date, never from anything the user typed. */
export function reportFileName(report: Pick<Report, "type" | "reportDate" | "illustrative">): string {
  return `salaryexit-${report.type}${report.illustrative ? "-sample" : ""}-${report.reportDate}.pdf`;
}
