"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { reportFileName } from "@/lib/reports/file-name";
import type { Report } from "@/lib/reports/model";

type State =
  | { status: "idle" }
  | { status: "working" }
  | { status: "ready"; url: string; file: File; started: boolean; canShare: boolean }
  | { status: "failed" };

/**
 * iOS browsers (and in-app browsers on iOS) may open a programmatic download
 * over the current page, losing what was typed. There the reader taps the link.
 */
function isIos(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

const linkClass = "inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-2";

type Props = { report: Report; tool: string; heading: string };

/** Makes the PDF in the browser. The PDF library and fonts load on first use only. */
export function DownloadPdfButton({ report, tool, heading }: Props) {
  const [state, setState] = useState<State>({ status: "idle" });
  const urlRef = useRef<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  const downloaded = () =>
    trackEvent("report_downloaded", { tool, report_type: report.type, format: "pdf" });

  const download = async () => {
    setState({ status: "working" });
    try {
      const { renderReportPdf } = await import("@/lib/reports/pdf");
      const bytes = await renderReportPdf(report);
      if (!mounted.current) return;

      const name = reportFileName(report);
      const file = new File([bytes as Uint8Array<ArrayBuffer>], name, { type: "application/pdf" });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(file);
      urlRef.current = url;

      const started = !isIos();
      if (started) {
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = name;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        downloaded();
      }
      const canShare = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
      setState({ status: "ready", url, file, started, canShare });
    } catch {
      if (mounted.current) setState({ status: "failed" });
    }
  };

  const share = async (file: File) => {
    try {
      await navigator.share({ files: [file] });
    } catch {
      // Closing the share sheet also rejects; the link stays available.
    }
  };

  return (
    <>
      <Button
        variant="primary"
        className="min-h-11"
        onClick={download}
        disabled={state.status === "working"}
        aria-busy={state.status === "working"}
        aria-label={`Download PDF: ${heading}`}
      >
        {state.status === "working" ? "Preparing PDF…" : "Download PDF"}
      </Button>
      <div role="status" className="order-last w-full">
        {state.status === "ready" ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="text-sm text-foreground-secondary">
              {state.started ? "PDF ready. If the download did not start:" : "PDF ready. Save it from here:"}
            </p>
            <a
              href={state.url}
              download={state.file.name}
              target="_blank"
              rel="noopener"
              className={linkClass}
              onClick={state.started ? undefined : downloaded}
            >
              Save PDF
            </a>
            {state.canShare ? (
              <button type="button" className={linkClass} onClick={() => share(state.file)}>
                Share PDF
              </button>
            ) : null}
          </div>
        ) : null}
        {state.status === "failed" ? (
          <p className="text-sm text-negative">
            The PDF could not be made. Check your connection and try again, or use Print / save as PDF.
          </p>
        ) : null}
      </div>
    </>
  );
}
