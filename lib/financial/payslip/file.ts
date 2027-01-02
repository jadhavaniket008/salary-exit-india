/** Decides from the bytes (not only the name) what an uploaded payslip file is, and applies limits. */

export const MAX_PAYSLIP_FILE_BYTES = 200 * 1024;
export const MAX_PDF_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_PAGES = 6;

export const UNSUPPORTED_DOCUMENT_MESSAGE =
  "Image and Office files are not supported. Upload the payslip as a PDF, or as a .txt or .csv file, or type the values.";

export type TextFileResult = { ok: true; text: string } | { ok: false; error: string };
export type FileKindResult = { ok: true; kind: "pdf" | "text" } | { ok: false; error: string };

/** Readers accept the PDF header anywhere in the first 1 KB. */
export const PDF_HEADER_WINDOW = 1024;

export function isPdfHeader(bytes: Uint8Array): boolean {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, PDF_HEADER_WINDOW));
  return head.includes("%PDF-");
}

/** Classifies by content, then checks the size limit for that kind. `head` is the first 1 KB or more. */
export function classifyPayslipFile(name: string, size: number, head: Uint8Array): FileKindResult {
  if (size === 0) return { ok: false, error: "This file is empty." };
  if (isPdfHeader(head) && !SIGNATURES.slice(1).some((signature) => startsWith(head, signature))) {
    return size > MAX_PDF_BYTES
      ? { ok: false, error: "This PDF is larger than 5 MB. Export only the payslip pages, or type the values." }
      : { ok: true, kind: "pdf" };
  }
  if (/\.pdf$/i.test(name)) {
    return { ok: false, error: "This file is named .pdf but is not a PDF, so it was not opened." };
  }
  if (SIGNATURES.some((signature) => startsWith(head, signature))) {
    return { ok: false, error: UNSUPPORTED_DOCUMENT_MESSAGE };
  }
  const metaError = checkPayslipFileMeta(name, size);
  return metaError ? { ok: false, error: metaError } : { ok: true, kind: "text" };
}

const SIGNATURES: readonly number[][] = [
  [0x25, 0x50, 0x44, 0x46], // %PDF
  [0x89, 0x50, 0x4e, 0x47], // PNG
  [0xff, 0xd8, 0xff], // JPEG
  [0x47, 0x49, 0x46, 0x38], // GIF8
  [0x50, 0x4b, 0x03, 0x04], // ZIP (docx, xlsx)
  [0xd0, 0xcf, 0x11, 0xe0], // legacy Office
  [0x52, 0x49, 0x46, 0x46], // RIFF (webp)
  [0x49, 0x49, 0x2a, 0x00], // TIFF
  [0x4d, 0x4d, 0x00, 0x2a], // TIFF
];

const startsWith = (bytes: Uint8Array, signature: number[]) => signature.every((byte, i) => bytes[i] === byte);

/** Text files only: name and size, so wrong files can be rejected before reading. */
export function checkPayslipFileMeta(name: string, size: number): string | null {
  if (/\.(pdf|png|jpe?g|gif|webp|heic|tiff?|bmp|docx?|xlsx?)$/i.test(name)) return UNSUPPORTED_DOCUMENT_MESSAGE;
  if (!/\.(txt|csv)$/i.test(name)) return "Only PDF, .txt or .csv files can be uploaded.";
  if (size === 0) return "This file is empty.";
  if (size > MAX_PAYSLIP_FILE_BYTES) return "This file is larger than 200 KB. Copy the payslip lines and paste them instead.";
  return null;
}

export function readPayslipTextFile(name: string, bytes: Uint8Array): TextFileResult {
  const metaError = checkPayslipFileMeta(name, bytes.length);
  if (metaError) return { ok: false, error: metaError };
  if (SIGNATURES.some((signature) => startsWith(bytes, signature))) {
    return { ok: false, error: UNSUPPORTED_DOCUMENT_MESSAGE };
  }

  const encoding =
    bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  let text: string;
  try {
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, error: "This file is not readable text. Save it as UTF-8 text, or paste the lines instead." };
  }
  // NUL and other control characters (tab, newline, form feed excluded) mean binary content.
  if (/[\u0000-\u0008\u000b\u000e-\u001f]/.test(text)) {
    return { ok: false, error: "This looks like a binary file, not text. Paste the payslip lines instead." };
  }
  if (text.trim() === "") return { ok: false, error: "This file has no text in it." };
  return { ok: true, text };
}
