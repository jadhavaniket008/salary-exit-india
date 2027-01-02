/** Plain-text checklist built from a reconciliation. Made in the browser; never sent anywhere. */

import { formatInr } from "@/lib/format-inr";
import { CERTIFICATE_INFO, type ReconInput, type ReconResult } from "./reconcile";

const money = (value: number | null) => (value === null ? "not entered" : formatInr(Math.round(value)));

export function balanceSentence(balance: number | null): string {
  if (balance === null) return "Enter TDS deducted to see whether tax is short or in excess.";
  const rounded = Math.round(balance);
  if (Math.abs(rounded) <= 10) return "Tax deducted matches the full-year estimate.";
  return rounded > 0
    ? `About ${formatInr(rounded)} may still be payable when you file your return.`
    : `About ${formatInr(-rounded)} may have been deducted in excess; it is claimed through your return.`;
}

export function buildChecklist(input: ReconInput, result: ReconResult): string {
  const info = CERTIFICATE_INFO[input.kind];
  const differing = result.lines.filter((line) => line.status === "differs");
  const unchecked = result.lines.filter((line) => line.status === "unchecked");
  const out: string[] = [
    `${info.name.toUpperCase()} RECONCILIATION CHECKLIST`,
    `${info.period} · ${input.regime === "new" ? "New" : "Old"} tax regime`,
    "Estimate for your own checking. Not a tax return, tax advice or an official form.",
    "",
    `LINES THAT DIFFER (${differing.length})`,
  ];

  if (differing.length === 0) out.push("None of the lines that could be compared differ.");
  for (const line of differing) {
    out.push(
      `[ ] ${line.label}${line.row ? ` (${line.row})` : ""}`,
      `    Certificate: ${money(line.certificate)} | ${line.compareLabel}: ${money(line.compare)}`,
      `    Why it can happen: ${line.explanation}`,
      `    Ask payroll: ${line.ask}`,
    );
  }

  if (unchecked.length > 0) {
    out.push("", "NOT COMPARED — check by hand");
    for (const line of unchecked) out.push(`[ ] ${line.label}: ${line.explanation}`);
  }

  if (result.warnings.length > 0) {
    out.push("", "WARNINGS");
    for (const warning of result.warnings) out.push(`[ ] ${warning}`);
  }

  out.push("", "FULL-YEAR ESTIMATE");
  const year = result.fullYear;
  if (year) {
    out.push(
      `Taxable income: ${money(year.liability.taxableIncome)}`,
      `Tax for the year: ${money(year.taxForYear)}`,
      `TDS by this employer: ${money(year.currentTds)}`,
      `TDS by previous employer: ${money(year.previousTds)}`,
      `Other declared TDS and TCS: ${money(year.otherTdsAndTcs)}`,
      balanceSentence(year.balance),
    );
  } else {
    out.push(result.unsupported ?? "Not available.");
  }

  out.push(
    "",
    "ALWAYS CHECK",
    `[ ] The certificate was downloaded from TRACES and signed by the employer${input.kind === "form130" ? " (a certificate made any other way is not a valid Form 130)" : ""}.`,
    "[ ] Your name and PAN, the employer’s TAN, the tax year and your period of employment are right (Part A).",
    `[ ] Quarter-wise tax deposited matches ${info.creditStatement}.`,
    "[ ] The regime shown is the one you expect.",
    "[ ] You have a certificate from every employer you worked for during the year.",
    `[ ] Corrections go through the employer: a revised ${info.quarterlyStatement}, then a fresh certificate.`,
    "",
    "KEEP TOGETHER",
    "[ ] Every payslip for April to March and any final settlement statement",
    `[ ] ${input.kind === "form130" ? "Form 122 (previous employer details) and Form 124 (claims) you submitted" : "Form 12B (previous employer details) and Form 12BB (claims) you submitted"}`,
    "[ ] Rent receipts, investment and insurance proofs",
  );

  return out.join("\n");
}
