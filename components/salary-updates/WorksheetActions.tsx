"use client";

import { PrintableText } from "@/components/salary-updates/PrintableText";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { downloadBlob } from "@/lib/sharing/render";

/** Download or print a plain-text worksheet made entirely in the browser. */
export function WorksheetActions({ text, filename, tool, disabled = false }: {
  text: string;
  filename: string;
  tool: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        className="min-h-11"
        disabled={disabled}
        onClick={() => {
          downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), filename);
          trackEvent("report_downloaded", { tool, format: "txt" });
        }}
      >
        Download text
      </Button>
      <Button
        className="min-h-11"
        variant="secondary"
        disabled={disabled}
        onClick={() => {
          trackEvent("report_downloaded", { tool, format: "print" });
          window.print();
        }}
      >
        Print
      </Button>
      {disabled ? null : <PrintableText text={text} />}
    </div>
  );
}
