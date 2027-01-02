import { SALARYEXIT_CONSENT_STORAGE_KEY } from "../lib/consent";
import { test, expect } from "./fixtures";
import { SECRET_AMOUNT } from "./card-helpers";
import { SHARE_FLOWS } from "./sharing-flows";

type CapturedEvent = { provider: "gtag" | "plausible"; name: string; params: Record<string, unknown> };

async function installAnalyticsCapture(page: import("@playwright/test").Page): Promise<void> {
  await page.addInitScript(() => {
    const bag: CapturedEvent[] = [];
    (window as unknown as { __analyticsEvents: CapturedEvent[] }).__analyticsEvents = bag;
    window.gtag = (...args: unknown[]) => {
      const [, name, params] = args as [string, string, Record<string, unknown>];
      bag.push({ provider: "gtag", name, params: params ?? {} });
    };
    window.plausible = (name: string, opts?: { props?: Record<string, unknown> }) => {
      bag.push({ provider: "plausible", name, params: opts?.props ?? {} });
    };
  });
}

function eventsOn(page: import("@playwright/test").Page): Promise<CapturedEvent[]> {
  return page.evaluate(() => (window as unknown as { __analyticsEvents: CapturedEvent[] }).__analyticsEvents ?? []);
}

function assertPayloadsClean(events: CapturedEvent[]): void {
  const blob = JSON.stringify(events);
  expect(blob).not.toContain(SECRET_AMOUNT);
  expect(blob).not.toMatch(/₹/);
  for (const evt of events) {
    for (const value of Object.values(evt.params)) {
      if (typeof value === "string") {
        expect(value).not.toMatch(/\d{4,}/);
      }
    }
  }
}

test.describe("analytics payloads", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(
        key,
        JSON.stringify({ necessary: true, analytics: true, ads: false, updatedAt: new Date().toISOString() })
      );
    }, SALARYEXIT_CONSENT_STORAGE_KEY);
    await installAnalyticsCapture(page);
  });

  for (const flow of SHARE_FLOWS.slice(0, 6)) {
    test(`${flow.id} does not leak distinctive inputs`, async ({ page }) => {
      await page.goto(flow.path);
      await flow.prepare(page);
      await page.waitForTimeout(2_200);
      const events = await eventsOn(page);
      expect(events.some((e) => e.name === "calculator_view" || e.name === "calculator_started" || e.name === "calculator_use")).toBeTruthy();
      assertPayloadsClean(events);
    });
  }

  test("share actions emit intent events without amounts", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/salary-calculator");
    await page.locator("#gross").fill(SECRET_AMOUNT);
    await page.getByRole("button", { name: "Calculate" }).click();
    await page.getByRole("button", { name: "Create result card" }).click();
    await page.getByRole("button", { name: "Copy summary" }).click();
    await page.waitForTimeout(300);
    const events = await eventsOn(page);
    expect(events.some((e) => e.name === "share_intent")).toBeTruthy();
    assertPayloadsClean(events);
  });
});

test.describe("consent gating", () => {
  test("nothing fires until analytics consent is granted", async ({ page }) => {
    await page.addInitScript((key) => localStorage.removeItem(key), SALARYEXIT_CONSENT_STORAGE_KEY);
    await installAnalyticsCapture(page);
    await page.goto("/salary-calculator");
    const banner = page.getByRole("dialog", { name: "Cookies & privacy choices" });
    const bannerOn = await banner
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    test.skip(!bannerOn, "Build with NEXT_PUBLIC_ENABLE_CONSENT_BANNER=true for this test");
    await page.locator("#gross").fill(SECRET_AMOUNT);
    await page.getByRole("button", { name: "Calculate" }).click();
    await page.waitForTimeout(2_500);
    let events = await eventsOn(page);
    expect(events).toHaveLength(0);

    await page.evaluate((key) => {
      localStorage.setItem(
        key,
        JSON.stringify({ necessary: true, analytics: true, ads: false, updatedAt: new Date().toISOString() })
      );
      window.dispatchEvent(new CustomEvent("salaryexit-consent-updated"));
    }, SALARYEXIT_CONSENT_STORAGE_KEY);
    await page.waitForTimeout(2_500);
    events = await eventsOn(page);
    expect(events.length).toBeGreaterThan(0);
    assertPayloadsClean(events);
  });
});