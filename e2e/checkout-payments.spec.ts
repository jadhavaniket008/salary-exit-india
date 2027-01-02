import { expect, test } from "./fixtures";

/** Checkout → simulate pay → enter figures → PDF download (test provider, port 3133). */
test.describe("paid report checkout", () => {
  test("completes purchase with the local simulator", async ({ page }) => {
    await page.goto("/checkout");
    await expect(page.getByRole("heading", { name: "Paid reports" })).toBeVisible();
    await expect(page.getByText("Test mode: no real money moves.")).toBeVisible();

    await page
      .getByRole("button", { name: /Continue to pay/i })
      .first()
      .click();

    await expect(page).toHaveURL(/\/checkout\/order$/, { timeout: 20_000 });
    await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "created");

    await page.getByRole("button", { name: "Simulate successful payment" }).click();
    await expect(page.getByTestId("order-status")).toHaveAttribute("data-status", "paid", { timeout: 15_000 });

    await page.getByLabel("Annual CTC").fill("1800000");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Create and download PDF" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/salaryexit-.*\.pdf$/);

    await expect(page.getByText("Your PDF is ready.")).toBeVisible();
    await expect(page.getByText(/create this report \d+ more time/i)).toBeVisible();
  });
});