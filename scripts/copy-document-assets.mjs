/**
 * Copies the PDF and OCR runtime files from node_modules into public/, so the
 * payslip analyser never fetches them from a CDN. Runs before `dev` and `build`;
 * the output folders are generated and gitignored.
 */

import { cpSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const modules = path.join(root, "node_modules");

function copy(from, to) {
  mkdirSync(path.dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
}

const pdf = path.join(modules, "pdfjs-dist");
const pdfOut = path.join(root, "public", "pdfjs");
rmSync(pdfOut, { recursive: true, force: true });
// The legacy build carries the polyfills that older mobile browsers need.
copy(path.join(pdf, "legacy", "build", "pdf.worker.min.mjs"), path.join(pdfOut, "pdf.worker.min.mjs"));
copy(path.join(pdf, "cmaps"), path.join(pdfOut, "cmaps"));
copy(path.join(pdf, "standard_fonts"), path.join(pdfOut, "standard_fonts"));
copy(path.join(pdf, "iccs"), path.join(pdfOut, "iccs"));
// Image decoders only. The QuickJS files run PDF JavaScript and are deliberately left out.
for (const file of [
  "jbig2.wasm",
  "jbig2_nowasm_fallback.js",
  "openjpeg.wasm",
  "openjpeg_nowasm_fallback.js",
  "qcms_bg.wasm",
  "LICENSE_JBIG2",
  "LICENSE_OPENJPEG",
  "LICENSE_PDFJS_JBIG2",
  "LICENSE_PDFJS_OPENJPEG",
  "LICENSE_PDFJS_QCMS",
  "LICENSE_QCMS",
]) {
  copy(path.join(pdf, "wasm", file), path.join(pdfOut, "wasm", file));
}

const ocrOut = path.join(root, "public", "ocr");
rmSync(ocrOut, { recursive: true, force: true });
copy(path.join(modules, "tesseract.js", "dist", "worker.min.js"), path.join(ocrOut, "worker.min.js"));
copy(path.join(modules, "tesseract.js", "dist", "worker.min.js.LICENSE.txt"), path.join(ocrOut, "worker.min.js.LICENSE.txt"));
// tesseract.js picks one of these three LSTM cores from the browser's SIMD support.
for (const variant of ["lstm", "simd-lstm", "relaxedsimd-lstm"]) {
  const file = `tesseract-core-${variant}.wasm.js`;
  copy(path.join(modules, "tesseract.js-core", file), path.join(ocrOut, "core", file));
}
copy(
  path.join(modules, "@tesseract.js-data", "eng", "4.0.0_best_int", "eng.traineddata.gz"),
  path.join(ocrOut, "lang", "eng.traineddata.gz")
);

console.log("Copied PDF and OCR runtime files to public/pdfjs and public/ocr.");
