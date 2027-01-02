"use client";

import { createPortal } from "react-dom";
import { PAY_FIELDS, type PayField, type WrappedInput, type WrappedResult } from "@/lib/financial/wrapped/engine";
import { money, summaryRows } from "@/lib/financial/wrapped/summary";
import { MONTH_NAMES, type WrappedYear } from "@/lib/financial/wrapped/years";

const SHORT_LABELS: Record<PayField, string> = {
  gross: "Gross",
  takeHome: "Take-home",
  bonusGross: "Bonus",
  bonusNet: "Bonus net",
  tds: "TDS",
  employeePf: "Emp. PF",
  employerPf: "Er. PF",
  professionalTax: "Prof. tax",
};

/** Hidden on screen; on paper it replaces everything else on the page. */
const PRINT_CSS = `
.wrapped-print { display: none; }
@media print {
  @page { margin: 12mm; }
  html, body { background: #fff !important; color: #000 !important; }
  body > *:not(.wrapped-print) { display: none !important; }
  body > .wrapped-print { display: block; color: #000; font-size: 11pt; }
  .wrapped-print table { width: 100%; border-collapse: collapse; margin-top: 8pt; }
  .wrapped-print th, .wrapped-print td { border-bottom: 1px solid #ccc; padding: 3pt 4pt; text-align: left; vertical-align: top; }
  .wrapped-print .monthly { font-size: 8pt; }
}
`;

/** Mounted only in the browser (the story view opens after user interaction). */
export function PrintSummary({ config, input, result, illustrative }: {
  config: WrappedYear;
  input: WrappedInput;
  result: WrappedResult;
  illustrative: boolean;
}) {
  return createPortal(
    <div className="wrapped-print">
      <style>{PRINT_CSS}</style>
      <h1 style={{ fontSize: "18pt", fontWeight: 700 }}>Salary Wrapped {config.year}: annual summary</h1>
      <p>
        {illustrative ? "Illustrative example. " : ""}Calendar year January–December {config.year}. January–March is in{" "}
        {config.janToMarTaxPeriod}; April–December in {config.aprToDecTaxPeriod}. Estimates from user entries; not a
        salary certificate, tax filing or advice.
      </p>
      <table>
        <tbody>
          {summaryRows(config.year, input, result).map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>
                {row.value}
                {row.note ? ` (${row.note})` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {input.mode === "monthly" ? (
        <table className="monthly">
          <caption style={{ textAlign: "left" }}>Monthly entries (— means not entered)</caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              {PAY_FIELDS.map((f) => (
                <th key={f} scope="col">{SHORT_LABELS[f]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {input.months.map((month, i) => (
              <tr key={MONTH_NAMES[i]}>
                <th scope="row">{MONTH_NAMES[i]}</th>
                {PAY_FIELDS.map((f) => (
                  <td key={f}>{month[f] === null ? "—" : money(month[f])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {result.warnings.length > 0 ? (
        <ul>
          {result.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}
      <p>SalaryExit.in</p>
    </div>,
    document.body,
  );
}
