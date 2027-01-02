import { readFile } from "node:fs/promises";
import type { Download, Page } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { expect, test } from "./fixtures";

const SAMPLES = [
  "Salary breakdown report",
  "Appraisal report",
  "Offer comparison report",
  "Resignation readiness report",
  "Payslip explanation",
  "Relocation report",
  "Job switch tax worksheet",
  "Salary negotiation pack",
  "Annual salary summary",
];

const squash = (value: string) => value.replace(/\s+/g, "");

async function pdfText(bytes: Uint8Array): Promise<{ pages: number; text: string }> {
  const task = getDocument({ data: bytes, verbosity: 0 });
  const pdf = await task.promise;
  let text = "";
  for (let number = 1; number <= pdf.numPages; number++) {
    const content = await (await pdf.getPage(number)).getTextContent();
    text += content.items.map((item) => ("str" in item ? item.str : "")).join("");
  }
  const pages = pdf.numPages;
  await task.destroy();
  return { pages, text: squash(text) };
}

async function expectValidPdf(download: Download, title: string) {
  const bytes = new Uint8Array(await readFile(await download.path()));
  expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe("%PDF-");
  const { pages, text } = await pdfText(bytes);
  expect(pages).toBeGreaterThanOrEqual(1);
  expect(text).toContain(squash(title));
  expect(text).toContain("₹");
  expect(text).toContain(squash("Illustrative — fictional data"));
  expect(text).toContain(squash("Tax Year 2026–27"));
  expect(text).toContain(squash(`Page ${pages} of ${pages}`));
}

const downloadButton = (page: Page, title: string) =>
  page.getByRole("button", { name: `Download PDF: Sample: ${title.toLowerCase()}` });

const heavyRequests = (page: Page) => {
  const fonts: string[] = [];
  page.on("request", (request) => {
    if (/\.ttf(\?|$)/i.test(request.url())) fonts.push(request.url());
  });
  return fonts;
};

test.describe("sample report PDFs", () => {
  test("every template downloads as a valid PDF", async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const fonts = heavyRequests(page);
    await page.goto("/salary-reports", { waitUntil: "networkidle" });
    expect(fonts, "report fonts must not load before a click").toEqual([]);

    for (const title of SAMPLES) {
      const button = downloadButton(page, title);
      await button.scrollIntoViewIfNeeded();
      const box = await button.boundingBox();
      expect(box?.height, `${title} button height`).toBeGreaterThanOrEqual(44);
      const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
      expect(download.suggestedFilename()).toMatch(/^salaryexit-[a-z-]+-sample-\d{4}-\d{2}-\d{2}\.pdf$/);
      await expectValidPdf(download, title);
    }

    expect(fonts.length).toBe(2);
    for (const url of fonts) expect(new URL(url).origin).toBe(new URL(baseURL as string).origin);
  });

  test("offers a link to save again, and no sideways scroll", async ({ page }) => {
    await page.goto("/salary-reports");
    await Promise.all([page.waitForEvent("download"), downloadButton(page, SAMPLES[0]).click()]);
    const save = page.getByRole("link", { name: "Save PDF" });
    await expect(save).toBeVisible();
    const [again] = await Promise.all([page.waitForEvent("download"), save.click()]);
    await expectValidPdf(again, SAMPLES[0]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("explains a failure and keeps printing available", async ({ page }) => {
    await page.route(/\.ttf(\?|$)/i, (route) => route.abort());
    await page.goto("/salary-reports");
    await downloadButton(page, SAMPLES[0]).click();
    await expect(page.getByText("The PDF could not be made.")).toBeVisible();
    await expect(downloadButton(page, SAMPLES[0])).toBeEnabled();
    await page.unroute(/\.ttf(\?|$)/i);
    await Promise.all([page.waitForEvent("download"), downloadButton(page, SAMPLES[0]).click()]);
  });

  test("keyboard users can download", async ({ page }) => {
    await page.goto("/salary-reports", { waitUntil: "networkidle" });
    await downloadButton(page, SAMPLES[1]).focus();
    const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Enter")]);
    await expectValidPdf(download, SAMPLES[1]);
  });
});

test.describe("on iOS", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    viewport: { width: 390, height: 844 },
  });

  // User-agent emulation in Chromium only; this does not exercise real Safari.
  test("waits for a tap instead of navigating away", async ({ page }) => {
    await page.goto("/salary-reports", { waitUntil: "networkidle" });
    let downloads = 0;
    page.on("download", () => downloads++);
    await downloadButton(page, SAMPLES[0]).click();
    await expect(page.getByText("PDF ready. Save it from here:")).toBeVisible();
    expect(downloads).toBe(0);
    expect(page.url()).toContain("/salary-reports");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Save PDF" }).click(),
    ]);
    await expectValidPdf(download, SAMPLES[0]);
  });
});

test.describe("negotiation pack", () => {
  test("the reader's own pack stays print only while the paid pack is not on sale", async ({ page }) => {
    await page.goto("/salary-negotiation");
    await page.getByRole("button", { name: "Load example (illustrative)" }).click();
    await expect(page.getByRole("button", { name: "Print / save as PDF: Your negotiation pack" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Download PDF/ })).toHaveCount(0);
  });
});
