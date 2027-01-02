/**
 * Browser adapter for pdf.js. Loaded only by dynamic import after the user picks a
 * PDF. The worker and its data files are served from this origin (see
 * scripts/copy-document-assets.mjs). PDF JavaScript and XFA are never run.
 */

import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { MAX_PDF_PAGES } from "@/lib/financial/payslip/file";
import { pdfTextItem, type TextItem } from "@/lib/financial/payslip/layout";

const ASSETS = "/pdfjs/";
const TIMEOUT_MS = 30_000;
const MAX_TEXT_ITEMS = 8_000;
/** Fewer characters than this in the whole file means there is no usable text layer. */
const MIN_TEXT_CHARS = 30;

/** A message that is safe to show to the user. */
export class DocumentError extends Error {
  override name = "DocumentError";
}

export type ScannedDocument = {
  pageCount: number;
  /** Draws one page on a canvas, `width` pixels wide. */
  renderPage: (pageNumber: number, width: number) => Promise<{ canvas: HTMLCanvasElement; scale: number }>;
  destroy: () => void;
};

export type PdfReadResult =
  | { kind: "text"; pages: TextItem[][]; skippedPages: number[] }
  | { kind: "scanned"; document: ScannedDocument };

export type PdfReadOptions = {
  signal: AbortSignal;
  /** Resolves with the password, or null to give up. */
  requestPassword: (wasWrong: boolean) => Promise<string | null>;
};

async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = `${ASSETS}pdf.worker.min.mjs`;
  return pdfjs;
}

async function pageItems(pdfjs: Awaited<ReturnType<typeof loadPdfjs>>, document: PDFDocumentProxy, number: number) {
  const page = await document.getPage(number);
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const items: TextItem[] = [];
  for (const item of content.items) {
    if (!("str" in item)) continue;
    const matrix = pdfjs.Util.transform(viewport.transform, item.transform);
    const placed = pdfTextItem(item.str, matrix, item.width, viewport);
    if (placed) items.push(placed);
  }
  page.cleanup();
  return items;
}

export async function readPdf(bytes: Uint8Array, { signal, requestPassword }: PdfReadOptions): Promise<PdfReadResult> {
  const pdfjs = await loadPdfjs();
  signal.throwIfAborted();

  const task: PDFDocumentLoadingTask = pdfjs.getDocument({
    data: bytes,
    enableXfa: false,
    disableAutoFetch: true,
    disableStream: true,
    disableRange: true,
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: true,
    maxImageSize: 30_000_000,
    cMapUrl: `${ASSETS}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${ASSETS}standard_fonts/`,
    wasmUrl: `${ASSETS}wasm/`,
    iccUrl: `${ASSETS}iccs/`,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  });
  const destroy = () => void task.destroy();

  let timer: ReturnType<typeof setTimeout> | undefined;
  let fail: (reason: unknown) => void = () => {};
  // destroy() does not settle every pending pdf.js promise, so abort and timeout race against it.
  const stopped = new Promise<never>((_resolve, reject) => {
    fail = reject;
  });
  stopped.catch(() => {});
  const startTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => fail(new DocumentError("This PDF took too long to read. Type the values instead.")), TIMEOUT_MS);
  };
  const onAbort = () => {
    destroy();
    fail(signal.reason);
  };
  signal.addEventListener("abort", onAbort, { once: true });

  task.onPassword = (submit: (password: string) => void, reason: number) => {
    clearTimeout(timer);
    void requestPassword(reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD).then((password) => {
      if (password === null) {
        fail(new DocumentError("The PDF was not opened because no password was given. Type the values instead."));
        return;
      }
      startTimer();
      submit(password);
    });
  };

  let keepOpen = false;
  try {
    startTimer();
    const document = await Promise.race([task.promise, stopped]);
    if (document.numPages > MAX_PDF_PAGES) {
      throw new DocumentError(
        `This PDF has ${document.numPages} pages; the limit is ${MAX_PDF_PAGES}. Export only the payslip pages, or type the values.`
      );
    }
    const pages: TextItem[][] = [];
    let itemCount = 0;
    for (let number = 1; number <= document.numPages; number++) {
      const items = await Promise.race([pageItems(pdfjs, document, number), stopped]);
      itemCount += items.length;
      if (itemCount > MAX_TEXT_ITEMS) throw new DocumentError("This PDF is too complex to be a payslip, so it was not read.");
      pages.push(items);
    }
    const characters = pages.flat().reduce((total, item) => total + item.str.trim().length, 0);
    if (characters >= MIN_TEXT_CHARS) {
      const skippedPages = pages.flatMap((items, i) => (items.length === 0 ? [i + 1] : []));
      return { kind: "text", pages, skippedPages };
    }

    keepOpen = true;
    return {
      kind: "scanned",
      document: {
        pageCount: document.numPages,
        destroy,
        renderPage: async (pageNumber, width) => {
          const page = await document.getPage(pageNumber);
          const scale = width / page.getViewport({ scale: 1 }).width;
          const viewport = page.getViewport({ scale });
          if (viewport.height > width * 3) throw new DocumentError("A page of this PDF has an unusual shape and was not read.");
          const canvas = globalThis.document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          // "print" does not wait for animation frames, so a background tab still finishes.
          await page.render({ canvas, viewport, intent: "print", annotationMode: pdfjs.AnnotationMode.DISABLE }).promise;
          page.cleanup();
          return { canvas, scale };
        },
      },
    };
  } catch (error) {
    if (signal.aborted || error instanceof DocumentError) throw error;
    const name = error instanceof Error ? error.name : "";
    if (name === "PasswordException") {
      throw new DocumentError("This PDF is password-protected and could not be opened. Type the values instead.");
    }
    throw new DocumentError(
      name === "InvalidPDFException"
        ? "This file is damaged or is not a valid PDF. Download it again, or type the values."
        : "This PDF could not be read. Paste the payslip text or type the values instead."
    );
  } finally {
    clearTimeout(timer);
    if (!keepOpen) {
      signal.removeEventListener("abort", onAbort);
      destroy();
    }
  }
}
