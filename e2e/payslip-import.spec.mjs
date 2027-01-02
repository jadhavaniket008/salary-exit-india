import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test as base, expect } from "@playwright/test";

/** Same behaviour as e2e/fixtures.ts — ESM .mjs avoids Playwright’s TS require shim on this repo. */
const test = base.extend({
  context: async ({ context }, runFixture) => {
    await context.route(
      /googletagmanager\.com|google-analytics\.com|googlesyndication\.com|doubleclick\.net|plausible\.io|ezoic/,
      (route) => route.abort()
    );
    await runFixture(context);
  },
  pageErrors: [
    async ({ page }, runFixture) => {
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await runFixture(errors);
      expect(errors, "uncaught page errors").toEqual([]);
    },
    { auto: true },
  ],
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(__dirname, "fixtures", "payslips");
const ROUTE = "/payslip-analyser";

function fixture(name) {
  return path.join(FIXTURES, name);
}

async function chooseUpload(page) {
  await page.goto(ROUTE);
  await page.getByText("Upload PDF or file", { exact: true }).click();
}

/** h3 review titles use role=status, which Playwright’s getByRole does not name-match reliably. */
const reviewPanel = (page) => page.getByText("Check what was read before analysing", { exact: true });
const emptyRead = (page) => page.getByText("No payslip lines were recognised", { exact: true });

test.describe("payslip import", () => {
  test("does not load PDF or OCR assets on unrelated pages", async ({ page }) => {
    const heavy = [];
    page.on("request", (req) => {
      const pathname = new URL(req.url()).pathname;
      if (pathname.startsWith("/pdfjs/") || pathname.startsWith("/ocr/")) heavy.push(pathname);
    });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(heavy, "PDF/OCR must lazy-load only from the payslip tool").toEqual([]);
  });

  test.beforeEach(async ({ page }) => {
    await chooseUpload(page);
  });

  test("reads a text-layer PDF and blocks analysis until review is confirmed", async ({ page }) => {
    await page.locator("#payslip-file").setInputFiles(fixture("two-column.pdf"));
    await expect(reviewPanel(page)).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator('[data-field="basic"] [data-testid="payslip-read-value"]')).toContainText("50,000");
    await expect(page.getByText("Confirm the values read from your payslip to see the analysis.")).toBeVisible();
    await page.getByRole("button", { name: "Values are correct — analyse" }).click();
    await expect(page.getByRole("heading", { name: "Your payslip, checked" })).toBeVisible({ timeout: 15_000 });
  });

  test("accepts drag-and-drop on the drop zone", async ({ page }) => {
    const bytes = await readFile(fixture("password-protected.pdf"));
    const data = Buffer.from(bytes).toString("base64");
    await page.getByTestId("payslip-dropzone").evaluate(
      (el, payload) => {
        const file = new File([Uint8Array.from(atob(payload.data), (c) => c.charCodeAt(0))], payload.name, {
          type: "application/pdf",
        });
        const dt = new DataTransfer();
        dt.items.add(file);
        el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
      },
      { name: "password-protected.pdf", data }
    );
    await expect(page.getByLabel(/password-protected/i)).toBeVisible({ timeout: 60_000 });
  });

  test("reads another layout via the file picker", async ({ page }) => {
    await page.locator("#payslip-file").setInputFiles(fixture("single-table.pdf"));
    await expect(reviewPanel(page)).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.locator('[data-field="da"] [data-testid="payslip-read-value"]')).toContainText("4,000");
  });

  test("opens a password-protected PDF locally", async ({ page }) => {
    await page.locator("#payslip-file").setInputFiles(fixture("password-protected.pdf"));
    await expect(page.getByLabel(/password-protected/i)).toBeVisible({ timeout: 15_000 });
    await page.getByLabel(/password-protected/i).fill("Demo-2026-pass");
    await page.getByRole("button", { name: "Open PDF" }).click();
    await expect(page.locator('[data-field="basic"] [data-testid="payslip-read-value"]')).toContainText("45,000", {
      timeout: 60_000,
    });
  });

  test("fails safely on a malformed PDF", async ({ page }) => {
    await page.locator("#payslip-file").setInputFiles(fixture("malformed.pdf"));
    await expect(page.locator("#payslip-import-error")).toContainText(/damaged|not a valid PDF/i, { timeout: 15_000 });
  });

  test("does not fill fields when the PDF is not a payslip", async ({ page }) => {
    await page.locator("#payslip-file").setInputFiles(fixture("not-a-payslip.pdf"));
    await expect(emptyRead(page)).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByRole("alert").filter({ hasText: /No payslip could be read from this file/ })).toBeVisible();
  });

  test("requires ticking low-confidence fields before analysis", async ({ page }) => {
    await page.getByText("Paste text", { exact: true }).click();
    await page.locator("#payslip-paste").fill("Basic & DA 55,000\nIncome Tax / TDS 900");
    await page.getByRole("button", { name: "Read this text" }).click();
    await expect(page.locator('[data-field="basic"][data-confidence="low"]')).toBeVisible();
    await page.getByRole("button", { name: "Values are correct — analyse" }).click();
    await expect(page.getByText(/low-confidence values first/i)).toBeVisible();
    await page.locator("#payslip-confirm-basic").check();
    await page.getByRole("button", { name: "Values are correct — analyse" }).click();
    await expect(page.getByRole("heading", { name: "Your payslip, checked" })).toBeVisible();
  });

  test("Clear all data stops import state", async ({ page }) => {
    await page.locator("#payslip-file").setInputFiles(fixture("two-column.pdf"));
    await expect(reviewPanel(page)).toBeVisible({
      timeout: 60_000,
    });
    await page.getByRole("button", { name: "Clear all data" }).click();
    await expect(reviewPanel(page)).toBeHidden();
    await page.getByText("Upload PDF or file", { exact: true }).click();
    await expect(page.locator("#payslip-file")).toBeVisible();
  });
});

test.describe("payslip OCR", () => {
  test("loads only same-origin assets when reading a scan", async ({ page }) => {
    test.setTimeout(180_000);
    const origin = new URL(test.info().project.use.baseURL ?? "http://localhost:3123").origin;
    const offOrigin = [];
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.protocol.startsWith("http") && url.origin !== origin) offOrigin.push(req.url());
    });

    await chooseUpload(page);
    await page.locator("#payslip-file").setInputFiles(fixture("scanned-image-only.pdf"));
    await expect(page.getByText(/looks like a scan/i)).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Read the scan on this device" }).click();
    await expect(reviewPanel(page)).toBeVisible({
      timeout: 150_000,
    });
    expect(offOrigin, "OCR and PDF readers must not call external hosts").toEqual([]);
    await expect(page.locator('[data-field="basic"][data-confidence="medium"]')).toBeVisible();
  });
});