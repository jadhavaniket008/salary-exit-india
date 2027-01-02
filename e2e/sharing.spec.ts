import fs from "node:fs";
import path from "node:path";
import type { CardFormatId } from "../lib/sharing/card";
import {
  FORMAT_EXPECTED,
  SECRET_AMOUNT,
  assertNoSecrets,
  exportShareCanvasPng,
  openSharePanel,
  pngDimensions,
  selectCardFormat,
  waitForShareCanvas,
} from "./card-helpers";
import { SHARE_FLOWS, SHAREABLE_OG_ROUTES } from "./sharing-flows";
import { SALARYEXIT_CONSENT_STORAGE_KEY } from "../lib/consent";
import { test, expect } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({ necessary: true, analytics: true, ads: false, updatedAt: new Date().toISOString() })
    );
  }, SALARYEXIT_CONSENT_STORAGE_KEY);
});

const EVIDENCE_DIR = path.join(process.cwd(), "docs", "salaryexit-v2", "evidence", "cards");

const FORMATS: CardFormatId[] = ["portrait", "story", "social"];

function ensureEvidenceDir(): void {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

for (const flow of SHARE_FLOWS) {
  test.describe(`share cards · ${flow.id}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(flow.path);
      await flow.prepare(page);
      await expect(page.getByRole("button", { name: "Create result card" }).first()).toBeVisible({ timeout: 45_000 });
    });

    for (const format of FORMATS) {
      test(`${format} PNG matches expected dimensions`, async ({ page }, testInfo) => {
        ensureEvidenceDir();
        await openSharePanel(page);
        await selectCardFormat(page, format);
        const png = await exportShareCanvasPng(page);
        const dims = pngDimensions(png);
        const expected = FORMAT_EXPECTED[format];
        expect(dims).toEqual({ width: expected.w, height: expected.h });

        const file = path.join(EVIDENCE_DIR, `${flow.id}-${format}-${testInfo.project.name}.png`);
        fs.writeFileSync(file, png);
        expect(png.includes(Buffer.from(SECRET_AMOUNT))).toBe(false);
      });
    }

    test("copy summary and link hide salary; WhatsApp encodes safe text", async ({ page, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await openSharePanel(page);
      await waitForShareCanvas(page, "portrait");

      await page.getByRole("button", { name: "Copy summary" }).first().click();
      const summary = await page.evaluate(() => navigator.clipboard.readText());
      assertNoSecrets(summary);
      expect(summary).toContain("salaryexit.in");

      await page.getByRole("button", { name: "Copy link" }).first().click();
      const link = await page.evaluate(() => navigator.clipboard.readText());
      const parsed = new URL(link);
      expect(parsed.searchParams.get("utm_source")).toBe("share");
      assertNoSecrets(parsed.search);
      const scenario = parsed.searchParams.get("scenario");
      if (scenario) {
        expect(scenario).toMatch(/^[a-z0-9-]+$/);
        assertNoSecrets(scenario);
      }

      const waPromise = page.waitForEvent("popup");
      await page.getByRole("button", { name: "WhatsApp" }).first().click();
      const wa = await waPromise;
      expect(wa.url()).toMatch(/whatsapp\.com|wa\.me/);
      assertNoSecrets(decodeURIComponent(wa.url()));
      await wa.close();
    });
  });
}

test.describe("Web Share API", () => {
  test("native share passes file when supported; cancel and missing API show honest statuses", async ({ page }) => {
    await page.goto("/salary-calculator");
    await page.locator("#gross").fill("1500000");
    await page.locator("form").getByRole("button", { name: "Calculate", exact: true }).click();
    await openSharePanel(page);
    await waitForShareCanvas(page, "portrait");

    await page.evaluate(() => {
      let calls = 0;
      (window as unknown as { __shareCalls: number }).__shareCalls = 0;
      navigator.canShare = (data: ShareData) => Boolean(data.files?.length);
      navigator.share = async (data: ShareData) => {
        calls += 1;
        (window as unknown as { __shareCalls: number }).__shareCalls = calls;
        if (!(data.files?.length === 1)) throw new Error("expected one file");
        if (String(data.text).includes("1234567")) throw new Error("text leaked");
      };
    });

    await page.getByRole("button", { name: "Share…" }).click();
    await expect(page.locator('[aria-label="Share result card"] [role="status"]')).toContainText(
      /share menu|cannot see|not ready|cancelled|did not work/i
    );
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __shareCalls: number }).__shareCalls ?? 0))
      .toBe(1);

    await page.evaluate(() => {
      navigator.share = async () => {
        const err = new DOMException("aborted", "AbortError");
        throw err;
      };
    });
    await page.getByRole("button", { name: "Share…" }).click();
    await expect(page.locator('[aria-label="Share result card"] [role="status"]')).toContainText("Share cancelled");

    await page.evaluate(() => {
      delete (navigator as { share?: typeof navigator.share }).share;
    });
    await page.getByRole("button", { name: "Share…" }).click();
    await expect(page.locator('[aria-label="Share result card"] [role="status"]')).toContainText(
      /copied|not supported|blocked/i
    );
    await expect(page.locator('[aria-label="Share result card"] [role="status"]')).not.toContainText(
      /posted|received|sent successfully/i
    );
  });
});

test.describe("Recipient experience", () => {
  test("shared challenge link shows context; reset clears recipient edits", async ({ page }) => {
    await page.goto("/challenge?scenario=20l-remote-vs-25l-office&utm_source=share&utm_medium=copy&utm_campaign=challenge");
    await expect(page.getByText(/Someone shared this SalaryExit tool with you/)).toBeVisible();
    await expect(page.getByText(/Illustrative/i).first()).toBeVisible();
    await page.getByText("Option A", { exact: true }).click();
    await page.getByRole("button", { name: "Reveal the answer" }).click();
    await page.getByLabel("Option A rent a month").fill("40000");
    await page.getByRole("button", { name: "Reset numbers" }).click();
    await expect(page.getByLabel("Option A rent a month")).toHaveValue("");
  });
});

test.describe("Open Graph previews", () => {
  for (const route of SHAREABLE_OG_ROUTES) {
    test(`og:image is 1200×630 for ${route}`, async ({ request, baseURL }) => {
      const html = await (await request.get(route)).text();
      const match = html.match(/property="og:image" content="([^"]+)"/);
      expect(match?.[1], "og:image").toBeTruthy();
      const raw = match![1].replace(/&amp;/g, "&");
      const imagePath = raw.replace(/^https?:\/\/[^/]+/, "");
      const png = Buffer.from(await (await request.get(`${baseURL}${imagePath}`)).body());
      const dims = pngDimensions(png);
      expect(dims).toEqual({ width: 1200, height: 630 });
      assertNoSecrets(png.toString("latin1"));
    });
  }
});