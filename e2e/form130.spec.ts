import { readFile } from "node:fs/promises";
import { expect, test } from "./fixtures";

const PATH = "/form-16-reconciliation";

const noHorizontalScroll = () => document.documentElement.scrollWidth <= window.innerWidth;

test.describe("Form 130 / Form 16 reconciliation", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PATH);
    // The empty state is server rendered; wait for hydration before typing.
    await page.waitForLoadState("networkidle");
  });

  test("starts empty, with a canonical link and a link to the Form 16 guide", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Form 130 (Form 16) reconciliation");
    await expect(page.getByText("or load an illustrative example", { exact: false })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/form-16-reconciliation$/);
    await expect(page.getByRole("link", { name: "how to read Form 16", exact: true })).toHaveAttribute(
      "href",
      "/tax-guides/how-to-read-form-16",
    );
    expect(await page.evaluate(noHorizontalScroll)).toBe(true);
  });

  test("illustrative job change shows the undeclared previous salary and the shortfall", async ({ page }, testInfo) => {
    await page.getByRole("button", { name: "Illustrative: changed jobs" }).click();

    await expect(page.locator('[data-line="previousSalary"]')).toHaveAttribute("data-status", "differs");
    await expect(page.locator('[data-line="taxPayable"]')).toHaveAttribute("data-status", "match");
    await expect(page.locator('[data-status="differs"]')).toHaveCount(1);
    await expect(page.getByTestId("balance-sentence")).toContainText("₹1,50,800 may still be payable");
    await expect(page.getByTestId("full-year")).toContainText("₹17,25,000");

    expect(await page.evaluate(noHorizontalScroll)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("job-change-full.png"), fullPage: true });
    await page.getByTestId("recon-summary").scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath("job-change-summary.png") });
  });

  test("typed figures are reconciled, and nothing reaches the network, URL or storage", async ({ page }) => {
    const sent: string[] = [];
    page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));
    const storedBefore = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));

    await page.locator("#certificate-grossSalary").fill("13,73,911");
    await page.locator("#certificate-standardDeduction").fill("75000");
    await page.locator("#certificate-tdsDeducted").fill("41237");
    await page.locator("#payslips-gross").fill("13,73,911");
    await page.locator("#payslips-tds").fill("47913");
    await page.getByRole("checkbox", { name: "I had another employer in this tax year" }).check();
    await page.locator("#previous-gross").fill("386419");

    await expect(page.locator('[data-line="gross"]')).toHaveAttribute("data-status", "match");
    const tds = page.locator('[data-line="tdsPayslips"]');
    await expect(tds).toHaveAttribute("data-status", "differs");
    await expect(tds).toContainText("Ask payroll:");
    await expect(page.locator('[data-line="salaryIncome"]')).toHaveAttribute("data-status", "unchecked");

    // Enter in a field must not submit anything.
    await page.locator("#previous-gross").press("Enter");
    // Longer than the deferred analytics view event.
    await page.waitForTimeout(2000);

    const url = new URL(page.url());
    expect(url.pathname + url.search + url.hash).toBe(PATH);
    const figures = ["1373911", "13,73,911", "41237", "47913", "386419"];
    for (const figure of figures) {
      expect(sent.filter((entry) => entry.includes(figure)), `network must not contain ${figure}`).toEqual([]);
    }
    expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]))).toBe(storedBefore);
    const events = await page.evaluate(() => JSON.stringify((window as unknown as { dataLayer?: unknown[] }).dataLayer ?? []));
    for (const figure of figures) expect(events).not.toContain(figure);

    await page.reload();
    await expect(page.locator("#certificate-grossSalary")).toHaveValue("");
  });

  test("shows field errors for bad input and recovers", async ({ page }) => {
    await page.locator("#payslips-gross").fill("abc");
    await expect(page.getByText("Gross earnings on payslips must be a number.")).toBeVisible();
    await expect(page.getByText("Fix the highlighted boxes", { exact: false })).toBeVisible();
    await page.locator("#payslips-gross").fill("900000");
    await page.locator("#certificate-grossSalary").fill("900000");
    await expect(page.locator('[data-line="gross"]')).toHaveAttribute("data-status", "match");
  });

  test("downloads the checklist, prints it, and clears everything", async ({ page }, testInfo) => {
    await page.getByRole("button", { name: "Illustrative: mismatches" }).click();
    await expect(page.locator('[data-status="differs"]')).toHaveCount(4);
    await page.locator('[data-line="section123"]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath("mismatch-lines.png") });
    await page.screenshot({ path: testInfo.outputPath("mismatch-full.png"), fullPage: true });

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download text" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("form-130-checklist.txt");
    const text = await readFile(await file.path(), "utf8");
    expect(text).toContain("LINES THAT DIFFER (4)");
    expect(text).toContain("About ₹11,981 may have been deducted in excess");

    // Print layout shows the checklist only.
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".worksheet-print")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeHidden();
    await page.screenshot({ path: testInfo.outputPath("print.png"), fullPage: true });
    await page.emulateMedia({ media: "screen" });

    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page.locator("#certificate-grossSalary")).toHaveValue("");
    await expect(page.locator(".worksheet-print")).toHaveCount(0);
  });

  test("switches to Form 16 wording and is operable from the keyboard", async ({ page }) => {
    await page.getByRole("radio", { name: "Form 130 · Tax Year 2026–27" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("radio", { name: "Form 16 · FY 2025–26" })).toBeChecked();
    await page.getByRole("button", { name: "Illustrative: mismatches" }).press("Enter");
    // Loading an example restores its own certificate type.
    await expect(page.getByRole("radio", { name: "Form 130 · Tax Year 2026–27" })).toBeChecked();
    await page.getByText("Form 16 · FY 2025–26", { exact: true }).click();
    await expect(page.locator('[data-line="section123"]')).toContainText("Section 80C");
    await expect(page.locator('[data-line="gross"]')).not.toContainText("Row 1(d)");
    await expect(page.getByLabel("Gross salary, this employer", { exact: true })).toHaveValue("1500000");
  });

  test("interactive controls are at least 44px tall", async ({ page }) => {
    await page.getByRole("button", { name: "Illustrative: changed jobs" }).click();
    const small = await page
      .locator("main")
      .locator('input:not([type="radio"]):not([type="checkbox"]), select, button, summary')
      .evaluateAll((elements) =>
        elements
          .filter((el) => el.getClientRects().length > 0 && el.getBoundingClientRect().height < 43.5)
          .map((el) => `${el.tagName} ${el.id || el.textContent?.trim().slice(0, 40)}`),
      );
    expect(small).toEqual([]);
  });

  test("fits a 360px screen", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "narrow-screen check");
    await page.setViewportSize({ width: 360, height: 780 });
    await page.getByRole("button", { name: "Illustrative: mismatches" }).click();
    expect(await page.evaluate(noHorizontalScroll)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("360-top.png") });
    await page.locator("#certificate-grossSalary").scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath("360-form.png") });
    await page.getByTestId("recon-summary").scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath("360-results.png") });
    await page.getByTestId("full-year").scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath("360-full-year.png") });
  });
});
