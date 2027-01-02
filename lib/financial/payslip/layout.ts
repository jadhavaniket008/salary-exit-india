/**
 * Geometry only: groups positioned text (from a PDF text layer or OCR) into rows of
 * label and number cells. Coordinates are page points with the origin at top left.
 */

import { MONTH_STAMP } from "./parse";

export type TextItem = {
  str: string;
  /** Left edge. */
  x: number;
  /** Vertical centre. */
  y: number;
  width: number;
  height: number;
  /** 0–100 from OCR; absent for a PDF text layer. */
  confidence?: number;
};

/**
 * A PDF text run in page space. `matrix` is the viewport transform applied to the
 * item transform. Returns null for slanted text (watermarks) and text off the page.
 */
export function pdfTextItem(
  str: string,
  matrix: readonly number[],
  width: number,
  page: { width: number; height: number }
): TextItem | null {
  const [a, b, c, d, x, baseline] = matrix;
  if (str.trim() === "" || a <= 0 || Math.abs(b / a) > 0.08) return null;
  if (x < -1 || x > page.width || baseline < 0 || baseline > page.height + 1) return null;
  const height = Math.hypot(c, d);
  return { str, x, y: baseline - height * 0.35, width, height };
}

export type TextCell = { text: string; x0: number; x1: number; height: number; confidence: number | null };

export type NumberCell = TextCell & {
  value: number;
  negative: boolean;
  grouped: boolean;
  /** OCR read a separator as a full stop and it was treated as a comma. */
  repaired: boolean;
};

export type Row = {
  /** The line as written, for masking and for showing what was not understood. */
  text: string;
  cells: (TextCell | NumberCell)[];
};

export const isNumberCell = (cell: TextCell | NumberCell): cell is NumberCell => "value" in cell;

const AMOUNT_TOKEN =
  /(?<![A-Za-z0-9.,])(-|\(\s*-?)?(\d{1,3}(?:,\d{2,3})*,\d{3}(?:\.\d+)?|\d+(?:\.\d+)?)(\/-)?(\))?(?![A-Za-z0-9]|[.,]\d)/g;

const blank = (text: string, pattern: RegExp) => text.replace(pattern, (match) => " ".repeat(match.length));

/** Replaces percentages, dates, section numbers and currency marks with spaces of equal length. */
export function blankNonAmounts(text: string): string {
  return [
    /\d+(?:\.\d+)?\s*%/g,
    /\b80\s*(?:c|ccd|d)\b/gi,
    /\b\d{1,3}\s?\(\d{1,2}[a-z]?\)/gi,
    /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g,
    /\b20[2-4]\d\s?[-–]\s?(?:20)?\d{2}(?![\d,])/g,
    MONTH_STAMP,
    /₹|(?<![a-z])(?:rs\.?|inr)(?![a-z])/gi,
    /[|[\]{}_]/g,
  ].reduce(blank, text);
}

type Piece = TextCell | NumberCell;

/** Splits one item into label and number pieces, estimating x from character position. */
function splitItem(item: TextItem, ocr: boolean): Piece[] {
  let text = item.str;
  let repaired = false;
  // Scanned "60.000" or "1,25.000" is a misread comma, not paise.
  if (ocr) {
    const fixed = text.replace(/(\d)\.(\d{3})(?!\d)/g, "$1,$2");
    repaired = fixed !== text;
    text = fixed;
  }
  text = blankNonAmounts(text);
  const charWidth = item.width / Math.max(text.length, 1);
  const confidence = item.confidence ?? null;
  const pieces: Piece[] = [];
  const position = (start: number, end: number) => ({
    x0: item.x + start * charWidth,
    x1: item.x + end * charWidth,
    height: item.height,
    confidence,
  });
  const addLabel = (start: number, end: number) => {
    const raw = text.slice(start, end);
    const trimmed = raw.trim();
    if (trimmed === "") return;
    const from = start + raw.indexOf(trimmed);
    pieces.push({ text: trimmed, ...position(from, from + trimmed.length) });
  };

  let last = 0;
  for (const match of text.matchAll(AMOUNT_TOKEN)) {
    const [token, sign = "", digits, , close] = match;
    addLabel(last, match.index);
    last = match.index + token.length;
    pieces.push({
      text: digits,
      ...position(match.index, last),
      value: Number(digits.replace(/,/g, "")),
      negative: sign.includes("-") || (sign.startsWith("(") && close === ")"),
      grouped: digits.includes(","),
      repaired: repaired && digits.includes(","),
    });
  }
  addLabel(last, text.length);
  return pieces;
}

/** Joins fragments that a PDF writer split apart ("1,25" + ",000" or "Spec" + "ial"). */
function joinFragments(items: TextItem[]): TextItem[] {
  const joined: TextItem[] = [];
  for (const item of items) {
    const previous = joined[joined.length - 1];
    const gap = previous ? item.x - (previous.x + previous.width) : Infinity;
    if (previous && gap < item.height * 0.12 && gap > -item.height * 0.5) {
      joined[joined.length - 1] = {
        ...previous,
        str: previous.str + item.str,
        width: item.x + item.width - previous.x,
        confidence:
          previous.confidence === undefined ? item.confidence : Math.min(previous.confidence, item.confidence ?? 100),
      };
    } else joined.push(item);
  }
  return joined;
}

function mergeLabels(pieces: Piece[]): Piece[] {
  const merged: Piece[] = [];
  for (const piece of pieces) {
    const previous = merged[merged.length - 1];
    if (previous && !isNumberCell(previous) && !isNumberCell(piece) && piece.x0 - previous.x1 < piece.height * 1.1) {
      merged[merged.length - 1] = {
        text: `${previous.text} ${piece.text}`,
        x0: previous.x0,
        x1: piece.x1,
        height: Math.max(previous.height, piece.height),
        confidence:
          previous.confidence === null || piece.confidence === null
            ? null
            : Math.min(previous.confidence, piece.confidence),
      };
    } else merged.push(piece);
  }
  return merged;
}

/** Text a reader would treat as a column or row label: at least two letters, not a Cr/Dr marker. */
export const isLabelText = (text: string) =>
  (text.match(/[a-z]/gi)?.length ?? 0) >= 2 && !/^\(?(cr|dr)\.?\)?$/i.test(text);

export function buildRows(items: TextItem[]): Row[] {
  const ocr = items.some((item) => item.confidence !== undefined);
  const sorted = items.filter((item) => item.str.trim() !== "").sort((a, b) => a.y - b.y || a.x - b.x);
  const groups: { y: number; items: TextItem[] }[] = [];
  for (const item of sorted) {
    const group = groups[groups.length - 1];
    if (group && Math.abs(item.y - group.y) <= Math.max(2, item.height * 0.55)) {
      group.y += (item.y - group.y) / (group.items.length + 1);
      group.items.push(item);
    } else groups.push({ y: item.y, items: [item] });
  }
  return groups.map((group) => {
    const ordered = joinFragments([...group.items].sort((a, b) => a.x - b.x));
    return {
      text: ordered.map((item) => item.str.trim()).join("  "),
      cells: mergeLabels(ordered.flatMap((item) => splitItem(item, ocr))),
    };
  });
}
