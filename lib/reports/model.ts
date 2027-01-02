/**
 * Typed report model shared by every report builder and the A4 renderer. Pure.
 */

import { DEFAULT_FINANCIAL_YEAR } from "@/lib/config/financial-year";
import { PF_MODEL_VERSION } from "@/lib/config/pf";
import { formatPercent, formatSignedInr } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";

export type ReportType =
  | "salary-breakdown"
  | "appraisal"
  | "offer-comparison"
  | "relocation"
  | "payslip-explanation"
  | "job-switch-tax"
  | "resignation-readiness"
  | "negotiation-pack"
  | "annual-summary";

export type ReportValue =
  | { kind: "inr"; value: number }
  | { kind: "signedInr"; value: number }
  | { kind: "percent"; value: number | null }
  | { kind: "text"; value: string };

export type ReportRow = { label: string; value: ReportValue };
export type ReportTableRow = { label: string; cells: ReportValue[] };
export type ReportTable = { title: string; columns: string[]; rows: ReportTableRow[]; note?: string };
export type ReportBarGroup = { title: string; bars: { label: string; value: number }[] };
export type ReportScenario = { name: string; description: string; rows: ReportRow[] };
export type ReportSource = { label: string; url: string };
export type ReportDocumentText = { title: string; body: string };

export type Report = {
  type: ReportType;
  /** Cover title. */
  title: string;
  /** True for fictional sample data. */
  illustrative: boolean;
  /** ISO date, yyyy-mm-dd, supplied by the caller. */
  reportDate: string;
  calculationVersion: string;
  financialYear: string;
  inputs: ReportRow[];
  summary: ReportRow[];
  tables: ReportTable[];
  bars: ReportBarGroup[];
  assumptions: string[];
  scenarios: ReportScenario[];
  checklist: string[];
  /** Draft letters or other free text, printed as written. */
  documents: ReportDocumentText[];
  limitations: string[];
  sources: ReportSource[];
  supportContact: string;
};

export type ReportMeta = {
  reportDate: string;
  illustrative?: boolean;
  supportContact?: string;
};

export const REPORT_CALCULATION_VERSION = `report-1.0 · ${DEFAULT_FINANCIAL_YEAR.id} · PF ${PF_MODEL_VERSION}`;

export const DEFAULT_SUPPORT_CONTACT = "SalaryExit India — use the Contact page on the website (/contact).";

export const inr = (value: number): ReportValue => ({ kind: "inr", value });
export const signedInr = (value: number): ReportValue => ({ kind: "signedInr", value });
export const percent = (value: number | null): ReportValue => ({ kind: "percent", value });
export const text = (value: string): ReportValue => ({ kind: "text", value });

/** Indian digit grouping for rupee values. */
export function formatReportValue(value: ReportValue): string {
  switch (value.kind) {
    case "inr":
      // A negative amount keeps its sign visible in print.
      return value.value < 0 && Math.round(value.value) !== 0
        ? formatSignedInr(value.value)
        : formatInr(Math.max(0, value.value));
    case "signedInr":
      return formatSignedInr(value.value);
    case "percent":
      return formatPercent(value.value);
    case "text":
      return value.value;
  }
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2026-12-31" → "31 December 2026", without time-zone conversion. */
export function formatReportDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const month = match ? MONTHS[Number(match[2]) - 1] : undefined;
  if (!match || !month) throw new RangeError("Report date must be yyyy-mm-dd.");
  return `${Number(match[3])} ${month} ${match[1]}`;
}

type ReportBody = Pick<Report, "type" | "title"> &
  Partial<
    Pick<
      Report,
      | "inputs"
      | "summary"
      | "tables"
      | "bars"
      | "assumptions"
      | "scenarios"
      | "checklist"
      | "documents"
      | "limitations"
      | "sources"
    >
  >;

const BASE_LIMITATIONS = [
  "These are estimates for planning. They are not tax filing, legal or financial advice.",
  "Your employer’s payroll, written policy and offer letter take precedence over any figure here.",
];

export function createReport(meta: ReportMeta, body: ReportBody): Report {
  formatReportDate(meta.reportDate);
  return {
    type: body.type,
    title: body.title,
    illustrative: meta.illustrative ?? false,
    reportDate: meta.reportDate,
    calculationVersion: REPORT_CALCULATION_VERSION,
    financialYear: DEFAULT_FINANCIAL_YEAR.label,
    inputs: body.inputs ?? [],
    summary: body.summary ?? [],
    tables: body.tables ?? [],
    bars: body.bars ?? [],
    assumptions: body.assumptions ?? [],
    scenarios: body.scenarios ?? [],
    checklist: body.checklist ?? [],
    documents: body.documents ?? [],
    limitations: [...BASE_LIMITATIONS, ...(body.limitations ?? [])],
    sources: body.sources ?? [],
    supportContact: meta.supportContact?.trim() || DEFAULT_SUPPORT_CONTACT,
  };
}
