/**
 * Local OCR for scanned payslips. Loaded only when the user asks for it. Every
 * runtime file comes from this origin (see scripts/copy-document-assets.mjs) and
 * nothing is written to the browser's storage.
 */

import type { Page, Worker as TesseractWorker } from "tesseract.js";
import type { TextItem } from "@/lib/financial/payslip/layout";
import { DocumentError, type ScannedDocument } from "./pdf-reader";

export const MAX_OCR_PAGES = 3;
const RENDER_WIDTH = 2000;
const TIMEOUT_MS = 120_000;

/** Words with their boxes, converted to the same page points a PDF text layer uses. */
function wordsOf(page: Page, scale: number): TextItem[] {
  return (page.blocks ?? []).flatMap((block) =>
    block.paragraphs.flatMap((paragraph) =>
      paragraph.lines.flatMap((line) => {
        const height = (line.bbox.y1 - line.bbox.y0) / scale;
        return line.words.map((word) => ({
          str: word.text,
          x: word.bbox.x0 / scale,
          y: (line.bbox.y0 + line.bbox.y1) / 2 / scale,
          width: (word.bbox.x1 - word.bbox.x0) / scale,
          height,
          confidence: word.confidence,
        }));
      })
    )
  );
}

export async function recogniseScan(
  document: ScannedDocument,
  { signal, onProgress }: { signal: AbortSignal; onProgress: (message: string) => void }
): Promise<TextItem[][]> {
  const { createWorker, OEM } = await import("tesseract.js");
  signal.throwIfAborted();

  let fail: (reason: unknown) => void = () => {};
  const stopped = new Promise<never>((_resolve, reject) => {
    fail = reject;
  });
  stopped.catch(() => {});

  let pageLabel = "Loading the reader…";
  // tesseract.js only hands back its Web Worker once loading ends. Capture it as it
  // is created so that cancelling or clearing can stop it at any moment.
  let thread: Worker | undefined;
  const capture = (created: Worker) => {
    thread = created;
  };
  const NativeWorker = window.Worker;
  window.Worker = class extends NativeWorker {
    constructor(url: string | URL, options?: WorkerOptions) {
      super(url, options);
      capture(this);
    }
  };
  let loading: Promise<TesseractWorker>;
  try {
    loading = createWorker("eng", OEM.LSTM_ONLY, {
      workerPath: "/ocr/worker.min.js",
      corePath: "/ocr/core",
      langPath: "/ocr/lang",
      workerBlobURL: false,
      cacheMethod: "none",
      gzip: true,
      logger: (message) => {
        if (message.status === "recognizing text") onProgress(`${pageLabel} ${Math.round(message.progress * 100)}%`);
      },
      errorHandler: () => fail(new DocumentError("The scan could not be read. Type the values instead.")),
    });
  } finally {
    window.Worker = NativeWorker;
  }
  loading.catch(() => {});

  const stop = () => thread?.terminate();
  const onAbort = () => {
    stop();
    fail(signal.reason);
  };
  signal.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(
    () => fail(new DocumentError("Reading the scan took too long. Type the values instead.")),
    TIMEOUT_MS
  );

  try {
    onProgress(pageLabel);
    const worker = await Promise.race([loading, stopped]);
    const pageCount = Math.min(document.pageCount, MAX_OCR_PAGES);
    const pages: TextItem[][] = [];
    for (let number = 1; number <= pageCount; number++) {
      pageLabel = `Reading page ${number} of ${pageCount}…`;
      onProgress(pageLabel);
      const { canvas, scale } = await Promise.race([document.renderPage(number, RENDER_WIDTH), stopped]);
      const { data } = await Promise.race([worker.recognize(canvas, { rotateAuto: true }, { blocks: true }), stopped]);
      pages.push(wordsOf(data, scale));
      // Release the page image straight away.
      canvas.width = 0;
      canvas.height = 0;
    }
    return pages;
  } catch (error) {
    if (signal.aborted || error instanceof DocumentError) throw error;
    throw new DocumentError("The scan could not be read. Type the values instead.");
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onAbort);
    stop();
  }
}
