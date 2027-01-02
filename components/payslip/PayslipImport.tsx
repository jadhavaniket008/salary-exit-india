"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import {
  classifyPayslipFile,
  MAX_PAYSLIP_FILE_BYTES,
  MAX_PDF_PAGES,
  PDF_HEADER_WINDOW,
  readPayslipTextFile,
} from "@/lib/financial/payslip/file";
import { parsePayslipText, type ParsedPayslip } from "@/lib/financial/payslip/parse";
import type { ScannedDocument } from "./pdf-reader";

const READ_FAILED = "The file could not be read. Paste the payslip lines or type the values instead.";

/** Only messages written for users are shown; anything else may quote the document. */
const messageFor = (error: unknown) => (error instanceof Error && error.name === "DocumentError" ? error.message : READ_FAILED);

type PasswordRequest = { wasWrong: boolean; answer: (password: string | null) => void };

/**
 * Paste or upload a payslip. Everything is read in the browser; only the parsed
 * result is handed on, and the file, password and page images are dropped.
 * Unmounting (for example "Clear all data") stops any work and its Web Workers.
 */
export function PayslipImport({
  method,
  onParsed,
}: {
  method: "paste" | "upload";
  onParsed: (parsed: ParsedPayslip) => void;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [scannedPages, setScannedPages] = useState(0);
  const [password, setPassword] = useState<PasswordRequest | null>(null);
  const [dragging, setDragging] = useState(false);
  const job = useRef<AbortController | null>(null);
  const scan = useRef<ScannedDocument | null>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  /** Stops the current read and releases the document. Touches refs only. */
  const release = () => {
    job.current?.abort();
    job.current = null;
    scan.current?.destroy();
    scan.current = null;
  };
  const reset = () => {
    release();
    setBusy("");
    setScannedPages(0);
    setPassword(null);
    setError("");
  };

  useEffect(() => release, []);
  useEffect(() => {
    if (method !== "upload") return;
    // A file dropped beside the box must not make the browser open it and lose the page.
    const ignore = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    window.addEventListener("dragover", ignore);
    window.addEventListener("drop", ignore);
    return () => {
      window.removeEventListener("dragover", ignore);
      window.removeEventListener("drop", ignore);
    };
  }, [method]);

  const readPasted = () => {
    if (text.trim() === "") {
      setError("Paste the payslip lines first.");
      return;
    }
    if (text.length > MAX_PAYSLIP_FILE_BYTES) {
      setError("That is too much text. Paste only the payslip lines.");
      return;
    }
    setError("");
    onParsed(parsePayslipText(text));
    setText("");
  };

  const readDocument = async (file: File, signal: AbortSignal) => {
    setBusy("Opening the PDF on this device…");
    const [{ readPdf }, { extractPayslip }] = await Promise.all([
      import("./pdf-reader"),
      import("@/lib/financial/payslip/extract"),
    ]);
    const result = await readPdf(new Uint8Array(await file.arrayBuffer()), {
      signal,
      requestPassword: (wasWrong) =>
        new Promise((resolve) => {
          setBusy("");
          setPassword({
            wasWrong,
            answer: (value) => {
              setPassword(null);
              if (value !== null) setBusy("Opening the PDF on this device…");
              resolve(value);
            },
          });
        }),
    });
    signal.throwIfAborted();
    setBusy("");
    if (result.kind === "scanned") {
      scan.current = result.document;
      setScannedPages(result.document.pageCount);
      return;
    }
    const parsed = extractPayslip(result.pages, "pdf");
    if (result.skippedPages.length > 0) {
      parsed.warnings.push(`Page ${result.skippedPages.join(", ")} has no readable text and was skipped.`);
    }
    onParsed(parsed);
  };

  const readFile = async (file: File) => {
    reset();
    const controller = new AbortController();
    job.current = controller;
    try {
      const head = new Uint8Array(await file.slice(0, PDF_HEADER_WINDOW + 16).arrayBuffer());
      const kind = classifyPayslipFile(file.name, file.size, head);
      if (controller.signal.aborted) return;
      if (!kind.ok) {
        setError(kind.error);
        return;
      }
      if (kind.kind === "pdf") {
        await readDocument(file, controller.signal);
        return;
      }
      const result = readPayslipTextFile(file.name, new Uint8Array(await file.arrayBuffer()));
      if (controller.signal.aborted) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onParsed(parsePayslipText(result.text));
    } catch (problem) {
      if (controller.signal.aborted) return;
      setBusy("");
      setPassword(null);
      setError(messageFor(problem));
    }
  };

  const readScan = async () => {
    const document = scan.current;
    const controller = job.current;
    if (!document || !controller) return;
    setError("");
    setScannedPages(0);
    setBusy("Loading the reader…");
    try {
      const [{ recogniseScan, MAX_OCR_PAGES }, { extractPayslip }] = await Promise.all([
        import("./ocr-reader"),
        import("@/lib/financial/payslip/extract"),
      ]);
      const pages = await recogniseScan(document, {
        signal: controller.signal,
        onProgress: (message) => {
          if (!controller.signal.aborted) setBusy(message);
        },
      });
      controller.signal.throwIfAborted();
      const parsed = extractPayslip(pages, "ocr");
      if (document.pageCount > MAX_OCR_PAGES) {
        parsed.warnings.push(`Only the first ${MAX_OCR_PAGES} scanned pages were read.`);
      }
      release();
      setBusy("");
      onParsed(parsed);
    } catch (problem) {
      if (controller.signal.aborted) return;
      release();
      setBusy("");
      setError(messageFor(problem));
    }
  };

  const submitPassword = (event: React.FormEvent) => {
    event.preventDefault();
    const value = passwordInput.current?.value ?? "";
    if (value === "" || !password) return;
    // The password lives only in this input and is wiped before it is used.
    if (passwordInput.current) passwordInput.current.value = "";
    password.answer(value);
  };

  const errorId = "payslip-import-error";

  return (
    <div className="space-y-3">
      {method === "paste" ? (
        <>
          <div className="space-y-1.5">
            <label htmlFor="payslip-paste" className="block text-sm font-medium text-foreground">
              Payslip text
            </label>
            <textarea
              id="payslip-paste"
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder={"Basic 60,000\nHRA 24,000\nProvident Fund 3,000\nNet Pay 81,000"}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : "payslip-paste-hint"}
              className="w-full rounded-xl border border-border-strong bg-surface-raised px-3 py-2.5 font-mono text-sm text-foreground"
            />
            <p id="payslip-paste-hint" className="text-xs text-foreground-muted">
              One line per item works best. The text is read on this device and cleared straight after.
            </p>
          </div>
          <Button variant="secondary" className="min-h-11" onClick={readPasted}>
            Read this text
          </Button>
        </>
      ) : (
        <div
          data-testid="payslip-dropzone"
          className={`space-y-2 rounded-xl border-2 border-dashed p-4 ${dragging ? "border-accent bg-surface-subtle" : "border-border-strong"}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files[0];
            if (file) void readFile(file);
          }}
        >
          <label htmlFor="payslip-file" className="block text-sm font-medium text-foreground">
            Payslip file: PDF (up to 5 MB, {MAX_PDF_PAGES} pages), .txt or .csv
          </label>
          <input
            id="payslip-file"
            type="file"
            accept=".pdf,.txt,.csv,application/pdf,text/plain,text/csv"
            aria-describedby={error ? errorId : "payslip-file-hint"}
            className="block min-h-11 w-full max-w-full text-sm text-foreground file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-border-strong file:bg-surface file:px-3 file:text-sm file:text-foreground"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void readFile(file);
            }}
          />
          <p id="payslip-file-hint" className="text-xs text-foreground-muted">
            You can also drag a file onto this box. It is read on this device, is not uploaded and is not kept.
          </p>
        </div>
      )}

      {password ? (
        <form onSubmit={submitPassword} className="space-y-2 rounded-xl border border-border bg-surface p-4">
          <label htmlFor="payslip-password" className="block text-sm font-medium text-foreground">
            This PDF is password-protected. Enter its password
          </label>
          <input
            ref={passwordInput}
            id="payslip-password"
            type="password"
            autoComplete="off"
            autoFocus
            aria-describedby="payslip-password-hint"
            className="min-h-11 w-full rounded-xl border border-border-strong bg-surface-raised px-3 py-2.5 text-base text-foreground"
          />
          <p id="payslip-password-hint" className="text-xs text-foreground-muted">
            It is used on this device to open the file and is not saved or sent.
          </p>
          {password.wasWrong ? (
            <p role="alert" className="text-sm text-negative">
              That password did not work. Try again.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="min-h-11">
              Open PDF
            </Button>
            <Button variant="ghost" className="min-h-11" onClick={reset}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {scannedPages > 0 ? (
        <div className="space-y-2 rounded-xl border border-border bg-surface p-4">
          <p role="status" className="text-sm text-foreground">
            This PDF looks like a scan: it has pictures of text, not text. It can be read on this device with OCR
            (English only). The reader is a download of about 7 MB from this site and can take a minute on a phone. OCR
            often misreads digits, so you will need to check every value.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" onClick={() => void readScan()}>
              Read the scan on this device
            </Button>
            <Button variant="ghost" className="min-h-11" onClick={reset}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {busy ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="text-sm text-foreground-secondary">
            {busy}
          </p>
          <Button variant="ghost" className="min-h-11" onClick={reset}>
            Cancel
          </Button>
        </div>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="text-sm text-negative">
          {error}
        </p>
      ) : null}
    </div>
  );
}
