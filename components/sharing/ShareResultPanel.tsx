"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { trackEvent } from "@/lib/analytics/events";
import { badgeText, CARD_FORMATS, CARD_SITE, type CardFormatId, type ShareCard } from "@/lib/sharing/card";
import {
  buildShareUrl,
  cardSummaryText,
  linkedinShareUrl,
  whatsappShareUrl,
  type ShareChannel,
} from "@/lib/sharing/links";
import { canvasToPng, downloadBlob, drawCard, loadCardFonts } from "@/lib/sharing/render";

type Props = {
  /** Short id used in analytics, filenames and campaign tags, e.g. "salary-hike". */
  tool: string;
  /** Route the shared link should open. */
  path: string;
  /** Predefined fictional scenario id, if the page is showing one unchanged. */
  scenarioId?: string;
  /** Card without any exact rupee amounts — the default. */
  card: ShareCard;
  /** Optional variant with selected amounts; only used after the user ticks the box. */
  cardWithAmounts?: ShareCard;
};

type Rendered = { key: string; file: File };

/**
 * Preview, download and share an anonymous result card. Nothing is uploaded:
 * the image is drawn in the browser.
 */
export function ShareResultPanel({ tool, path, scenarioId, card, cardWithAmounts }: Props) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<CardFormatId>("portrait");
  const [includeAmounts, setIncludeAmounts] = useState(false);
  const [status, setStatus] = useState("");
  const [manualCopy, setManualCopy] = useState("");
  const [readyKey, setReadyKey] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendered = useRef<Rendered | null>(null);
  const active = includeAmounts && cardWithAmounts ? cardWithAmounts : card;
  // Callers build a new card object on every render; redraw only when its content changes.
  const cardJson = JSON.stringify(active);
  const link = `${CARD_SITE}${path}`;
  const key = `${format}|${cardJson}`;

  // The image is prepared ahead of the click: some browsers only allow the share
  // sheet if it is opened straight from the user's action.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!open || !canvas) return;
    let cancelled = false;
    const content = JSON.parse(cardJson) as ShareCard;
    void (async () => {
      await loadCardFonts(content);
      if (cancelled || !drawCard(canvas, content, format, link)) return;
      const blob = await canvasToPng(canvas);
      if (cancelled || !blob) return;
      rendered.current = {
        key: `${format}|${cardJson}`,
        file: new File([blob], `salaryexit-${tool}-${format}.png`, { type: "image/png" }),
      };
      setReadyKey(`${format}|${cardJson}`);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, cardJson, format, link, tool]);

  const url = (channel: ShareChannel) =>
    buildShareUrl({ origin: window.location.origin, path, tool, channel, scenarioId });
  const currentFile = () => (rendered.current?.key === key ? rendered.current.file : null);
  const report = (message: string) => {
    setManualCopy("");
    setStatus(message);
  };

  const openPanel = () => {
    setOpen(true);
    trackEvent("result_card_generated", { tool }, { once: true });
  };

  const download = () => {
    const file = currentFile();
    if (!file) {
      report("The image is not ready. Try again in a moment.");
      return;
    }
    downloadBlob(file, file.name);
    trackEvent("result_card_downloaded", { tool, format }, { once: true });
    report("Download started.");
  };

  const copy = async (value: string, message: string) => {
    trackEvent("share_intent", { tool, channel: "copy" }, { once: true });
    try {
      await navigator.clipboard.writeText(value);
      trackEvent("share_action_completed", { tool, channel: "copy" }, { once: true });
      report(message);
    } catch {
      setManualCopy(value);
      setStatus("Copying is blocked in this browser. Select the text below and copy it.");
    }
  };

  const summaryWithLink = () => `${cardSummaryText(active)} ${url("copy")}`;

  const nativeShare = async () => {
    if (typeof navigator.share !== "function") {
      await copy(summaryWithLink(), "Sharing is not supported here, so the summary and link were copied.");
      return;
    }
    trackEvent("share_intent", { tool, channel: "native" }, { once: true });
    const file = currentFile();
    const data: ShareData = { title: "SalaryExit", text: cardSummaryText(active), url: url("native") };
    try {
      if (file && navigator.canShare?.({ files: [file] })) data.files = [file];
      await navigator.share(data);
      // The share sheet accepted the data; this does not show anything was sent or posted.
      trackEvent("share_action_completed", { tool, channel: "native" }, { once: true });
      report("Passed to your share menu. SalaryExit cannot see whether it was sent.");
    } catch (error) {
      report(
        error instanceof Error && error.name === "AbortError"
          ? "Share cancelled."
          : "Sharing did not work. Use Download, WhatsApp or Copy summary instead."
      );
    }
  };

  const openExternal = (channel: "whatsapp" | "linkedin") => {
    trackEvent("share_intent", { tool, channel }, { once: true });
    const target = channel === "whatsapp"
      ? whatsappShareUrl(`${cardSummaryText(active)} ${active.cta}: ${url(channel)}`)
      : linkedinShareUrl(url(channel));
    window.open(target, "_blank", "noopener,noreferrer");
  };

  if (!open) {
    return (
      <div className="rounded-xl border border-border bg-surface p-4">
        <p className="text-sm font-medium text-foreground">Share without revealing your salary</p>
        <p className="mt-1 text-xs text-foreground-secondary">
          Creates an image without rupee amounts, unless you choose to add them. A percentage can still hint at a pay
          range, so check the preview first.
        </p>
        <Button className="mt-3 min-h-11" variant="secondary" onClick={openPanel}>
          Create result card
        </Button>
      </div>
    );
  }

  return (
    <section aria-label="Share result card" className="space-y-4 rounded-xl border border-border bg-surface p-4">
      <fieldset>
        <legend className="text-sm font-medium text-foreground">Card size</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(Object.keys(CARD_FORMATS) as CardFormatId[]).map((id) => (
            <Button key={id} className="min-h-11" variant={format === id ? "primary" : "secondary"} aria-pressed={format === id} onClick={() => setFormat(id)}>
              {CARD_FORMATS[id].label}
            </Button>
          ))}
        </div>
      </fieldset>

      {cardWithAmounts ? (
        <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
          <input type="checkbox" className="h-4 w-4" checked={includeAmounts} onChange={(e) => setIncludeAmounts(e.target.checked)} />
          Include rupee amounts
        </label>
      ) : null}

      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${active.headline}. ${active.primaryValue} ${active.primaryLabel}. ${active.supporting.join(". ")}. ${badgeText(active.badge)}. ${link}`}
        data-ready={readyKey === key ? format : ""}
        className="mx-auto h-auto max-h-[28rem] w-auto max-w-full rounded-lg border border-border"
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Button className="min-h-11" onClick={download}>Download PNG</Button>
        <Button className="min-h-11" variant="secondary" onClick={nativeShare}>Share…</Button>
        <Button className="min-h-11" variant="secondary" onClick={() => openExternal("whatsapp")}>WhatsApp</Button>
        <Button className="min-h-11" variant="secondary" onClick={() => openExternal("linkedin")}>LinkedIn</Button>
        <Button className="min-h-11" variant="secondary" onClick={() => copy(summaryWithLink(), "Summary copied.")}>Copy summary</Button>
        <Button className="min-h-11" variant="secondary" onClick={() => copy(url("copy"), "Link copied.")}>Copy link</Button>
      </div>
      <p className="text-xs text-foreground-muted">
        LinkedIn shares the link only; attach the downloaded image to your post if you want it shown.
      </p>
      <p role="status" aria-live="polite" className="text-sm text-foreground-secondary">{status}</p>
      {manualCopy ? (
        <textarea
          readOnly
          aria-label="Text to copy"
          value={manualCopy}
          rows={3}
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded-lg border border-border bg-surface-subtle p-2 text-sm text-foreground"
        />
      ) : null}
    </section>
  );
}
