/** Browser-only canvas rendering for share cards. */

import { CARD_FORMATS, layoutCard, type CardFormatId, type Measure, type ShareCard } from "@/lib/sharing/card";

function fontFor(size: number, weight: number, mono = false): string {
  const style = getComputedStyle(document.documentElement);
  const family = style.getPropertyValue(mono ? "--font-geist-mono" : "--font-geist-sans").trim();
  const fallback = mono ? "ui-monospace, monospace" : "system-ui, sans-serif";
  return `${weight} ${size}px ${family ? `${family}, ` : ""}${fallback}`;
}

/**
 * Canvas text does not trigger web-font downloads reliably, so fetch every face
 * the card uses (including the subset that holds ₹) before measuring.
 */
export async function loadCardFonts(card: ShareCard): Promise<void> {
  if (!document.fonts?.load) return;
  const sample = `₹0123456789% ${card.kicker} ${card.headline} ${card.primaryValue} ${card.primaryLabel} ${card.supporting.join(" ")}`;
  await Promise.all(
    [
      fontFor(40, 500),
      fontFor(40, 600),
      fontFor(40, 700),
      fontFor(40, 700, true),
    ].map((font) => document.fonts.load(font, sample).catch(() => []))
  );
}

export function drawCard(canvas: HTMLCanvasElement, card: ShareCard, format: CardFormatId, link?: string): boolean {
  const { width, height } = CARD_FORMATS[format];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  const measure: Measure = (text, size, weight, mono) => {
    ctx.font = fontFor(size, weight, mono);
    return ctx.measureText(text).width;
  };

  for (const op of layoutCard(card, format, measure, link)) {
    if (op.type === "rect") {
      ctx.fillStyle = op.fill;
      if (op.radius && typeof ctx.roundRect === "function") {
        ctx.beginPath();
        ctx.roundRect(op.x, op.y, op.w, op.h, op.radius);
        ctx.fill();
      } else {
        ctx.fillRect(op.x, op.y, op.w, op.h);
      }
    } else {
      ctx.fillStyle = op.color;
      ctx.font = fontFor(op.size, op.weight, op.mono);
      ctx.textBaseline = "alphabetic";
      ctx.fillText(op.text, op.x, op.y);
    }
  }
  return true;
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
