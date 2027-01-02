/**
 * Print-path QA: Chromium page.pdf() on /salary-reports with report.css @media print.
 *
 *   E2E_PORT=3132 node docs/salaryexit-v2/samples/print-preview.mjs
 *
 * Writes one PDF per sample heading to <out>/ (default: samples/qa-print-preview/).
 */

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.E2E_PORT ?? 3123);
const base = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;
const outDir = path.join(here, process.env.PRINT_PREVIEW_OUT ?? "qa-print-preview");
mkdirSync(outDir, { recursive: true });

const squash = (value) => value.replace(/\s+/g, "");

async function pdfText(bytes) {
  const task = getDocument({ data: bytes, verbosity: 0 });
  const pdf = await task.promise;
  let text = "";
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    text += content.items.map((item) => ("str" in item ? item.str : "")).join("");
  }
  const pages = pdf.numPages;
  await task.destroy();
  return { pages, text: squash(text) };
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${base}/salary-reports`, { waitUntil: "networkidle" });

const titles = page.locator("h3.text-base.font-semibold");
const count = await titles.count();
if (count !== 9) {
  console.error(`Expected 9 sample report blocks, found ${count}`);
  process.exit(1);
}

let failed = 0;
for (let index = 0; index < count; index++) {
  const title = titles.nth(index);
  const heading = (await title.innerText()).trim();
  const section = title.locator("xpath=ancestor::section[1]");
  await section.locator("details").evaluate((el) => {
    el.open = true;
  });
  await section.locator(".se-report").evaluate((report) => {
    document.querySelectorAll(".se-print-target").forEach((node) => node.classList.remove("se-print-target"));
    document.body.classList.add("se-printing");
    report.classList.add("se-print-target");
  });
  await page.emulateMedia({ media: "print" });

  const bytes = await page.pdf({
    format: "A4",
    printBackground: true,
    margin: { top: "14mm", bottom: "14mm", left: "14mm", right: "14mm" },
  });

  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => {
    document.body.classList.remove("se-printing");
    document.querySelectorAll(".se-print-target").forEach((node) => node.classList.remove("se-print-target"));
  });

  const slug = heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const file = path.join(outDir, `print-${slug}.pdf`);
  writeFileSync(file, bytes);

  const { pages, text } = await pdfText(new Uint8Array(bytes));
  const reportTitle = heading.replace(/^Sample:\s*/i, "");
  const lower = text.toLowerCase();
  const ok =
    pages >= 1 &&
    lower.includes(squash(reportTitle).toLowerCase()) &&
    text.includes(squash("Tax Year 2026–27")) &&
    lower.includes("illustrative") &&
    lower.includes("fictional");
  console.log(`${heading}: ${pages} page(s), ${(bytes.length / 1024).toFixed(1)} KB — ${ok ? "OK" : "FAIL"}`);
  if (!ok) failed++;
}

await browser.close();
if (failed) process.exit(1);