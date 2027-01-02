"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import type { Report, ReportType } from "@/lib/reports/model";
import { DownloadPdfButton } from "./DownloadPdfButton";

const PRINTING_CLASS = "se-printing";
const TARGET_CLASS = "se-print-target";

/** Print only `element`; report.css hides the rest of the page while these classes are set. */
function printOnly(element: HTMLElement) {
  document.querySelectorAll(`.${TARGET_CLASS}`).forEach((node) => node.classList.remove(TARGET_CLASS));
  element.classList.add(TARGET_CLASS);
  document.body.classList.add(PRINTING_CLASS);
  window.addEventListener(
    "afterprint",
    () => {
      element.classList.remove(TARGET_CLASS);
      document.body.classList.remove(PRINTING_CLASS);
    },
    { once: true }
  );
  window.print();
}

type Props = {
  reportType: ReportType;
  /** Analytics tool id, e.g. "salary-reports". */
  tool: string;
  heading: string;
  defaultOpen?: boolean;
  onOpen?: () => void;
  /**
   * Pass the report to offer a generated PDF file. Only for free reports and
   * fictional samples: a user’s own paid-catalogue report must not be passed.
   */
  download?: Report;
  children: ReactNode;
};

/** Collapsible report preview with “Print / save as PDF” and, when allowed, “Download PDF”. */
export function PrintableReport({ reportType, tool, heading, defaultOpen = false, onOpen, download, children }: Props) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const headingId = useId();

  useEffect(() => {
    if (defaultOpen) trackEvent("report_preview", { tool, report_type: reportType }, { once: true });
  }, [defaultOpen, tool, reportType]);

  const opened = () => {
    trackEvent("report_preview", { tool, report_type: reportType }, { once: true });
    onOpen?.();
  };

  const print = () => {
    if (detailsRef.current) detailsRef.current.open = true;
    // Opening the print dialog is intent only; the browser does not report whether a PDF was saved.
    trackEvent("report_downloaded", { tool, report_type: reportType, format: "print" });
    if (targetRef.current) printOnly(targetRef.current);
  };

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className="text-base font-semibold text-foreground">{heading}</h3>
        <div className="flex flex-wrap items-center gap-2">
          {download ? <DownloadPdfButton report={download} tool={tool} heading={heading} /> : null}
          <Button variant="secondary" className="min-h-11" onClick={print} aria-label={`Print / save as PDF: ${heading}`}>
            Print / save as PDF
          </Button>
        </div>
      </div>
      <details
        ref={detailsRef}
        open={defaultOpen}
        onToggle={(e) => {
          if (e.currentTarget.open) opened();
        }}
      >
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-accent">
          Show or hide preview
        </summary>
        <div ref={targetRef} className="mt-2">{children}</div>
      </details>
    </section>
  );
}
