/**
 * Share-card model and layout. Pure: the layout takes a text-measure function so
 * it can be tested without a canvas. Rendering lives in lib/sharing/render.ts.
 *
 * Nothing is ever truncated: if the content does not fit, the whole card steps
 * down in size until it does.
 */

export type ShareCard = {
  /** Tool name shown above the headline. */
  kicker: string;
  headline: string;
  primaryValue: string;
  primaryLabel: string;
  /** Up to three short supporting lines. */
  supporting: string[];
  badge: "Estimate" | "Illustrative";
  cta: string;
};

export type CardFormatId = "portrait" | "story" | "social";

export const CARD_FORMATS: Record<CardFormatId, { width: number; height: number; label: string }> = {
  portrait: { width: 1080, height: 1350, label: "Post (4:5)" },
  story: { width: 1080, height: 1920, label: "Story (9:16)" },
  social: { width: 1200, height: 630, label: "Link preview (1.91:1)" },
};

export const CARD_COLORS = {
  background: "#FAFAF8",
  surface: "#FFFFFF",
  border: "#E5E4DF",
  text: "#1A1917",
  secondary: "#5C5B57",
  accent: "#1A6B45",
  accentLight: "#EBF5EF",
} as const;

/** Public host printed on every card and summary. */
export const CARD_SITE = "salaryexit.in";

export function badgeText(badge: ShareCard["badge"]): string {
  return badge === "Illustrative"
    ? "Illustrative figures · not tax or financial advice"
    : "Estimate · not tax or financial advice";
}

export type DrawOp =
  | { type: "rect"; x: number; y: number; w: number; h: number; fill: string; radius?: number }
  | { type: "text"; x: number; y: number; text: string; size: number; weight: number; color: string; mono?: boolean };

export type Measure = (text: string, size: number, weight: number, mono?: boolean) => number;

export function wrapText(
  text: string,
  maxWidth: number,
  size: number,
  weight: number,
  measure: Measure
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && measure(candidate, size, weight) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Largest size (stepping down) at which the value fits on one line. */
export function fitSize(text: string, maxWidth: number, start: number, min: number, measure: Measure): number {
  let size = start;
  while (size > min && measure(text, size, 700, true) > maxWidth) size -= 2;
  return size;
}

type Sizes = {
  pad: number;
  /** Space kept clear above and below (Stories are covered by app controls there). */
  top: number;
  bottom: number;
  kicker: number;
  headline: number;
  value: number;
  label: number;
  support: number;
  note: number;
  cta: number;
  link: number;
};

const SIZES: Record<CardFormatId, Sizes> = {
  portrait: { pad: 88, top: 104, bottom: 80, kicker: 34, headline: 76, value: 188, label: 42, support: 40, note: 28, cta: 34, link: 40 },
  story: { pad: 88, top: 220, bottom: 210, kicker: 38, headline: 92, value: 210, label: 48, support: 46, note: 30, cta: 38, link: 42 },
  social: { pad: 56, top: 54, bottom: 40, kicker: 26, headline: 58, value: 128, label: 30, support: 30, note: 21, cta: 25, link: 30 },
};

const LINE = 1.25;

type Block = { height: number; ops: DrawOp[]; fits: boolean };

/** Wrapped lines of one style, positioned from y = 0. */
function paragraph(
  value: string,
  x: number,
  width: number,
  size: number,
  weight: number,
  color: string,
  measure: Measure
): Block {
  const lines = wrapText(value, width, size, weight, measure);
  return {
    height: lines.length * size * LINE,
    fits: lines.every((line) => measure(line, size, weight) <= width),
    ops: lines.map((text, i) => ({
      type: "text",
      x,
      y: Math.round(i * size * LINE + size * 0.95),
      text,
      size,
      weight,
      color,
    })),
  };
}

function stack(blocks: Block[], gaps: number[]): Block {
  let height = 0;
  const ops: DrawOp[] = [];
  blocks.forEach((block, i) => {
    ops.push(...shift(block.ops, height));
    height += block.height + (i < blocks.length - 1 ? gaps[i] ?? 0 : 0);
  });
  return { height, ops, fits: blocks.every((b) => b.fits) };
}

const shift = (ops: DrawOp[], dy: number): DrawOp[] => ops.map((op) => ({ ...op, y: Math.round(op.y + dy) }));

/** The tinted box holding the headline figure and what it means. */
function panel(card: ShareCard, x: number, width: number, s: Sizes, k: number, measure: Measure, minHeight = 0): Block {
  const inset = Math.round(40 * k);
  const inner = width - inset * 2;
  const valueSize = fitSize(card.primaryValue, inner, Math.round(s.value * k), 32, measure);
  const labelSize = Math.round(s.label * k);
  const label = paragraph(card.primaryLabel, x + inset, inner, labelSize, 500, CARD_COLORS.text, measure);
  const valueHeight = valueSize * 1.1;
  const content = valueHeight + labelSize * 0.5 + label.height;
  const height = Math.max(minHeight, content + inset * 2);
  const top = (height - content) / 2;
  return {
    height,
    fits: label.fits && measure(card.primaryValue, valueSize, 700, true) <= inner,
    ops: [
      { type: "rect", x, y: 0, w: width, h: Math.round(height), fill: CARD_COLORS.accentLight, radius: Math.round(32 * k) },
      {
        type: "text",
        x: x + inset,
        y: Math.round(top + valueSize * 0.9),
        text: card.primaryValue,
        size: valueSize,
        weight: 700,
        color: CARD_COLORS.accent,
        mono: true,
      },
      ...shift(label.ops, top + valueHeight + labelSize * 0.5),
    ],
  };
}

function footer(card: ShareCard, link: string, format: CardFormatId, measure: Measure): Block {
  const s = SIZES[format];
  const width = CARD_FORMATS[format].width - s.pad * 2;
  const line = (value: string, size: number, weight: number, color: string): Block => {
    let fitted = size;
    while (fitted > 14 && measure(value, fitted, weight) > width) fitted -= 1;
    return paragraph(value, s.pad, width, fitted, weight, color, measure);
  };
  const body = stack(
    [
      line(badgeText(card.badge), s.note, 500, CARD_COLORS.secondary),
      line(`${card.cta} on SalaryExit`, s.cta, 600, CARD_COLORS.text),
      line(link, s.link, 700, CARD_COLORS.accent),
    ],
    [Math.round(s.note * 0.45), Math.round(s.cta * 0.2)]
  );
  const ruleGap = Math.round(s.note * 0.8);
  return {
    height: body.height + ruleGap,
    fits: body.fits,
    ops: [
      { type: "rect", x: s.pad, y: 0, w: width, h: 2, fill: CARD_COLORS.border },
      ...shift(body.ops, ruleGap),
    ],
  };
}

export function layoutCard(card: ShareCard, format: CardFormatId, measure: Measure, link: string = CARD_SITE): DrawOp[] {
  const { width, height } = CARD_FORMATS[format];
  const s = SIZES[format];
  const inner = width - s.pad * 2;
  const kickerText = card.badge === "Illustrative" ? `${card.kicker} · Illustrative` : card.kicker;
  const foot = footer(card, link, format, measure);
  const footTop = height - s.bottom - foot.height;
  const area = footTop - s.top - Math.round(s.support * 0.8);

  const build = (k: number): { block: Block; fits: boolean } => {
    const px = (n: number) => Math.round(n * k);
    const text = (value: string, column: number, size: number, weight: number, color: string) =>
      paragraph(value, s.pad, column, px(size), weight, color, measure);
    const supporting = (column: number) =>
      stack(
        card.supporting.slice(0, 3).map((item) => text(item, column, s.support, 500, CARD_COLORS.secondary)),
        [px(s.support * 0.45), px(s.support * 0.45)]
      );

    if (format === "social") {
      // Two columns: words on the left, the figure on the right.
      const left = 640;
      const gutter = 40;
      const words = stack(
        [
          text(kickerText.toUpperCase(), left, s.kicker, 700, CARD_COLORS.accent),
          text(card.headline, left, s.headline, 700, CARD_COLORS.text),
          supporting(left),
        ],
        [px(18), px(30)]
      );
      const box = panel(card, s.pad + left + gutter, inner - left - gutter, s, k, measure, Math.min(area, words.height));
      const block: Block = {
        height: Math.max(words.height, box.height),
        ops: [...words.ops, ...box.ops],
        fits: words.fits && box.fits,
      };
      return { block, fits: block.fits && block.height <= area };
    }

    const block = stack(
      [
        text(kickerText.toUpperCase(), inner, s.kicker, 700, CARD_COLORS.accent),
        text(card.headline, inner, s.headline, 700, CARD_COLORS.text),
        panel(card, s.pad, inner, s, k, measure),
        supporting(inner),
      ],
      [px(28), px(format === "story" ? 72 : 52), px(format === "story" ? 72 : 48)]
    );
    return { block, fits: block.fits && block.height <= area };
  };

  let k = 1;
  let built = build(k);
  while (!built.fits && k > 0.5) {
    k -= 0.02;
    built = build(k);
  }

  // Centre in the free space, leaning upwards.
  const offset = s.top + Math.max(0, (area - built.block.height) * 0.4);

  return [
    { type: "rect", x: 0, y: 0, w: width, h: height, fill: CARD_COLORS.background },
    { type: "rect", x: 0, y: 0, w: width, h: format === "social" ? 12 : 20, fill: CARD_COLORS.accent },
    ...shift(built.block.ops, offset),
    ...shift(foot.ops, footTop),
  ];
}
