/**
 * Render PDF pages to PNG with pdfjs-dist inside headless Chromium, for visual QA.
 *
 *   node docs/salaryexit-v2/samples/render-pages.mjs <pdf-or-folder> <out-folder> [--sheet]
 *
 * `--sheet` writes one contact-sheet PNG per PDF (up to four pages a row)
 * instead of one PNG per page. PNGs are review artefacts and are not committed.
 */

import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const here = path.dirname(fileURLToPath(import.meta.url));
const pdfjsDir = path.resolve(here, "../../../node_modules/pdfjs-dist/build");

const args = process.argv.slice(2);
const sheet = args.includes("--sheet");
const [input, outDir] = args.filter((arg) => !arg.startsWith("--"));
if (!input || !outDir) {
  console.error("Usage: node render-pages.mjs <pdf-or-folder> <out-folder> [--sheet]");
  process.exit(1);
}

const files = statSync(input).isDirectory()
  ? readdirSync(input).filter((name) => name.endsWith(".pdf")).map((name) => path.join(input, name))
  : [input];
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage();
let current = null;
await page.route("http://pdf.local/**", async (route) => {
  const url = new URL(route.request().url());
  if (url.pathname === "/") {
    return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>pdf</title>" });
  }
  if (url.pathname === "/file.pdf") {
    return route.fulfill({ contentType: "application/pdf", body: readFileSync(current) });
  }
  return route.fulfill({
    contentType: "text/javascript",
    body: readFileSync(path.join(pdfjsDir, path.basename(url.pathname))),
  });
});

for (const file of files) {
  current = file;
  await page.goto("http://pdf.local/");
  const images = await page.evaluate(async (asSheet) => {
    const pdfjs = await import("http://pdf.local/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "http://pdf.local/pdf.worker.min.mjs";
    const pdf = await pdfjs.getDocument({ url: "http://pdf.local/file.pdf" }).promise;
    const scale = asSheet ? 1.1 : 1.6;
    const canvases = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const pdfPage = await pdf.getPage(number);
      const viewport = pdfPage.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await pdfPage.render({ canvas, viewport }).promise;
      canvases.push(canvas);
    }
    if (!asSheet) return canvases.map((canvas) => canvas.toDataURL("image/png"));
    const perRow = Math.min(4, canvases.length);
    const gap = 12;
    const { width, height } = canvases[0];
    const board = document.createElement("canvas");
    board.width = perRow * width + (perRow + 1) * gap;
    const rows = Math.ceil(canvases.length / perRow);
    board.height = rows * height + (rows + 1) * gap;
    const context = board.getContext("2d");
    context.fillStyle = "#6b7280";
    context.fillRect(0, 0, board.width, board.height);
    canvases.forEach((canvas, index) => {
      context.drawImage(canvas, gap + (index % perRow) * (width + gap), gap + Math.floor(index / perRow) * (height + gap));
    });
    return [board.toDataURL("image/png")];
  }, sheet);

  const base = path.basename(file, ".pdf");
  images.forEach((data, index) => {
    const name = sheet ? `${base}.png` : `${base}-p${index + 1}.png`;
    writeFileSync(path.join(outDir, name), Buffer.from(data.split(",")[1], "base64"));
  });
  console.log(`${path.basename(file)} → ${images.length} image(s)`);
}

await browser.close();
