import path from "node:path";
import { JOURNEYS, journeyPath } from "../lib/journeys";
import { test, expect } from "./fixtures";

const EVIDENCE_DIR = path.join("docs", "salaryexit-v2", "evidence", "discovery");

const VIEWPORTS = [
  { name: "360", width: 360, height: 800 },
  { name: "390", width: 390, height: 844 },
  { name: "768", width: 768, height: 1024 },
  { name: "1440", width: 1440, height: 900 },
] as const;

async function assertNoHorizontalOverflow(page: import("@playwright/test").Page) {
  const overflows = await page.evaluate(() => {
    const root = document.documentElement;
    const bodyOverflow = document.body.scrollWidth > document.body.clientWidth + 1;
    const rootOverflow = root.scrollWidth > root.clientWidth + 1;
    return bodyOverflow || rootOverflow;
  });
  expect(overflows, "horizontal page scroll").toBe(false);
}

test.describe("discovery layout", () => {
  for (const viewport of VIEWPORTS) {
    test(`homepage and calculators fit at ${viewport.name}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const project = testInfo.project.name;

      await page.goto("/");
      await assertNoHorizontalOverflow(page);
      await page.screenshot({
        path: path.join(EVIDENCE_DIR, `homepage-${viewport.name}-${project}.png`),
        fullPage: true,
      });

      await page.goto("/calculators");
      await assertNoHorizontalOverflow(page);
      await page.screenshot({
        path: path.join(EVIDENCE_DIR, `calculators-${viewport.name}-${project}.png`),
        fullPage: true,
      });
    });
  }
});

test.describe("mobile menu keyboard", () => {
  test("opens and closes from the keyboard at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const menu = page.locator("details").filter({ has: page.getByText("Menu", { exact: true }) });
    const summary = menu.locator("summary");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(menu.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();

    const firstJourney = JOURNEYS[0]!;
    await expect(menu.getByRole("link", { name: firstJourney.title })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu.getByRole("navigation", { name: "Mobile navigation" })).toBeHidden();
  });
});

test.describe("journeys from homepage", () => {
  for (const journey of JOURNEYS) {
    test(`${journey.title} → directory → first tool`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/");

      const chooser = page.locator("section", { has: page.locator("#journeys-heading") });
      await chooser.locator(`a[href="${journeyPath(journey.id)}"]`).click();
      await expect(page).toHaveURL(/\/calculators/);

      const section = page.locator(`#${journey.id}`);
      await section.scrollIntoViewIfNeeded();
      await expect(section).toBeVisible();
      await expect(section.getByRole("heading", { name: journey.title, level: 2 })).toBeVisible();

      const first = journey.steps[0]!;
      await section.locator(`a[href="${first.href}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${first.href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\?.*)?$`), {
        timeout: 15_000,
      });
      await expect(page.locator("h1").first()).toBeVisible();
    });
  }

  test("unknown single-segment URLs render the site not-found page", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "We couldn’t find that page" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Compare job offers" })).toBeVisible();
  });

  test("malformed Instagram leftovers that are not repaired still show the not-found page", async ({
    page,
  }) => {
    const response = await page.goto("/unknown%EF%BF%BD");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "We couldn’t find that page" })).toBeVisible();
  });
});