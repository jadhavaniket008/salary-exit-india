import type { Page } from "@playwright/test";
import { expect } from "./fixtures";
import { CARD_FORMATS, type CardFormatId } from "../lib/sharing/card";

export const SECRET_AMOUNT = "1234567";

export const FORMAT_EXPECTED: Record<CardFormatId, { w: number; h: number }> = {
  portrait: { w: CARD_FORMATS.portrait.width, h: CARD_FORMATS.portrait.height },
  story: { w: CARD_FORMATS.story.width, h: CARD_FORMATS.story.height },
  social: { w: CARD_FORMATS.social.width, h: CARD_FORMATS.social.height },
};

export function pngDimensions(buf: Buffer): { width: number; height: number } {
  expect(buf[0]).toBe(0x89);
  expect(buf.toString("ascii", 1, 4)).toBe("PNG");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

export function assertNoSecrets(text: string, extras: string[] = []): void {
  const blocked = [SECRET_AMOUNT, ...extras].filter(Boolean);
  for (const secret of blocked) {
    expect(text, `must not contain ${secret}`).not.toContain(secret);
  }
  expect(text, "default share copy should not expose rupee amounts").not.toMatch(/₹/);
}

/** Wait until the share canvas has been drawn at the requested size. */
export async function waitForShareCanvas(page: Page, format: CardFormatId): Promise<void> {
  const canvas = page.locator('section[aria-label="Share result card"] canvas[role="img"]').first();
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute("data-ready", format, { timeout: 45_000 });
  const { w, h } = FORMAT_EXPECTED[format];
  await expect(canvas).toHaveJSProperty("width", w);
  await expect(canvas).toHaveJSProperty("height", h);
}

export async function exportShareCanvasPng(page: Page): Promise<Buffer> {
  const dataUrl = await page
    .locator('section[aria-label="Share result card"] canvas[role="img"]')
    .first()
    .evaluate((node) => (node as HTMLCanvasElement).toDataURL("image/png"));
  return Buffer.from(dataUrl.split(",")[1] ?? "", "base64");
}

export async function openSharePanel(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Create result card" }).first().click();
  await expect(page.getByRole("region", { name: "Share result card" }).first()).toBeVisible();
}

export async function selectCardFormat(page: Page, format: CardFormatId): Promise<void> {
  await page.getByRole("button", { name: CARD_FORMATS[format].label, exact: true }).click();
  await waitForShareCanvas(page, format);
}