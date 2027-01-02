import { test, expect } from "./fixtures";

test.describe("salary benchmark published comparison", () => {
  test("compares monthly earnings without requiring gender and stays usable on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/salary-benchmark-india");
    await expect(page.getByRole("heading", { name: "Compare with published earnings" })).toBeVisible();
    await expect(page.getByText(/Gender is not required/)).toBeVisible();
    await page.locator("#bench-amount").fill("45000");
    await expect(page.getByText(/Published reference average/)).toBeVisible();
    await expect(page.getByText(/This is not a percentile and not a statement that you are underpaid or overpaid/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: /underpaid/i })).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
    expect(overflow).toBe(false);
  });
});
