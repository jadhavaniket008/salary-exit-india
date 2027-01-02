"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, FormField } from "@/components/ui";
import {
  CSV_COLUMNS,
  CSV_MAX_BYTES,
  CSV_MAX_ROWS,
  evaluateOfferCsv,
  exportBulkCsv,
  SAMPLE_CSV,
} from "@/lib/business/csv";
import { trackEvent } from "@/lib/analytics/events";
import { formatInr } from "@/lib/format-inr";

export function BulkOfferCalculator({ onStart, onComplete }: { onStart: () => void; onComplete: () => void }) {
  const [text, setText] = useState("");
  const [fileError, setFileError] = useState("");

  const bulk = useMemo(() => (text.trim() === "" ? null : evaluateOfferCsv(text)), [text]);
  const rows = bulk?.ok ? bulk.rows : [];
  const valid = rows.flatMap((r) => (r.ok ? [r] : []));
  const invalid = rows.flatMap((r) => (r.ok ? [] : [r]));
  const hasResult = valid.length > 0;

  useEffect(() => {
    if (hasResult) onComplete();
  }, [hasResult, onComplete]);

  const update = (next: string) => {
    onStart();
    setFileError("");
    setText(next);
  };

  async function readFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    // Cleared so that choosing the same file again is noticed.
    input.value = "";
    if (!file) return;
    if (file.size > CSV_MAX_BYTES) {
      setText("");
      setFileError(`The file is larger than ${CSV_MAX_BYTES / 1024} KB.`);
      return;
    }
    try {
      update(await file.text());
    } catch {
      setFileError("The file could not be read.");
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob(["\uFEFF", exportBulkCsv(rows)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "salaryexit-offer-breakdown.csv";
    trackEvent("report_downloaded", { tool: "recruiter-demo", format: "csv" });
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-foreground-secondary">
        Up to {CSV_MAX_ROWS} rows and {CSV_MAX_BYTES / 1024} KB. Columns: <span className="break-all font-mono text-xs">{CSV_COLUMNS.join(", ")}</span>.
        Blank variable or bonus means zero. Do not add names or personal details. The file stays in this browser.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" className="min-h-11" onClick={() => {
          trackEvent("scenario_loaded", { tool: "recruiter-demo", scenario_id: "bulk-sample" });
          update(SAMPLE_CSV);
        }}>Load sample</Button>
        <Button variant="ghost" className="min-h-11" onClick={() => { setText(""); setFileError(""); }}>Clear rows</Button>
      </div>
      <FormField id="bulk-file" label="Choose a CSV file">
        <input
          id="bulk-file"
          type="file"
          accept=".csv,text/csv"
          className="block min-h-11 w-full text-sm text-foreground"
          onChange={(e) => void readFile(e.currentTarget)}
        />
      </FormField>
      <FormField id="bulk-text" label="Or paste CSV text" hint="Comma-separated, with the header row first. Sample rows are fictional and illustrative.">
        <textarea
          id="bulk-text"
          rows={6}
          spellCheck={false}
          value={text}
          onChange={(e) => update(e.target.value)}
          className="w-full rounded-xl border border-border-strong bg-surface-raised px-3 py-2 font-mono text-xs text-foreground"
        />
      </FormField>

      {fileError || (bulk && !bulk.ok) ? (
        <p role="alert" className="break-words rounded-lg border border-border bg-negative-bg p-3 text-sm text-negative">
          {fileError || (bulk && !bulk.ok ? bulk.error : "")}
        </p>
      ) : null}

      <div aria-live="polite" className="space-y-4">
        {rows.length > 0 ? (
          <p className="text-sm text-foreground">
            {valid.length} row{valid.length === 1 ? "" : "s"} calculated, {invalid.length} with errors.
          </p>
        ) : null}

        {invalid.length > 0 ? (
          <div className="max-h-64 overflow-y-auto rounded-lg border border-border bg-negative-bg p-3 text-sm text-negative" tabIndex={0} role="group" aria-label="Row errors">
            <ul className="space-y-1">
              {invalid.map((r) => (
                <li key={r.row}>
                  <span className="font-semibold">Row {r.row}:</span> {r.errors.join(" ")}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {hasResult ? (
          <>
            <div className="max-h-96 overflow-auto rounded-xl border border-border" tabIndex={0} role="group" aria-label="Bulk results">
              <table className="w-full text-left text-xs sm:text-sm">
                <caption className="sr-only">Estimated take-home for each imported offer, in the order supplied</caption>
                <thead className="bg-surface-subtle text-foreground-secondary">
                  <tr>
                    <th scope="col" className="px-2 py-2">Row and role</th>
                    <th scope="col" className="px-2 py-2 text-right">Monthly take-home</th>
                    <th scope="col" className="px-2 py-2 text-right">First-year cash</th>
                  </tr>
                </thead>
                <tbody>
                  {valid.map((r) => (
                    <tr key={r.row} className="border-t border-border">
                      <th scope="row" className="break-words px-2 py-2 font-medium text-foreground">
                        {r.row}. {r.input.roleTitle}
                        <span className="block text-xs font-normal text-foreground-muted">
                          {formatInr(r.input.fixedCtc)} fixed · {r.input.regime} regime
                        </span>
                      </th>
                      <td className="px-2 py-2 text-right tabular-nums text-foreground">{formatInr(r.result.monthlyTakeHome)}</td>
                      <td className="px-2 py-2 text-right tabular-nums text-foreground">{formatInr(r.result.firstYearCash)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button className="min-h-11" onClick={download}>Export results as CSV</Button>
            <p className="text-xs text-foreground-muted">
              Estimates only. The export holds valid rows; text that could run as a spreadsheet formula is prefixed with an apostrophe.
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
