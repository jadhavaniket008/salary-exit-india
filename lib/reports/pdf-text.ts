/**
 * Text preparation for the PDF renderer: replace what the font cannot draw and
 * wrap to a width. Pure.
 */

export const UNSUPPORTED_PLACEHOLDER = "[unsupported text]";

/** A single report string longer than this is cut, to bound work and page count. */
export const MAX_TEXT_LENGTH = 10_000;

/**
 * Scripts that draw correctly without shaping: Latin, Greek, Cyrillic,
 * punctuation and currency. Devanagari and other Indic scripts are in Noto Sans,
 * but fontkit's shaper can throw on them and pdf-lib ignores mark positioning,
 * so they are replaced, not drawn wrongly.
 */
const DRAWABLE_RANGES: readonly (readonly [number, number])[] = [
  [0x20, 0x7e],
  [0xa0, 0x52f],
  [0x1e00, 0x1fff],
  [0x2000, 0x206f],
  [0x20a0, 0x20cf],
  [0x2100, 0x214f],
  [0x2212, 0x2212],
];

const SUBSTITUTES: Record<string, string> = {
  "\t": " ",
  "→": "->",
  "←": "<-",
  "≈": "~",
  "≤": "<=",
  "≥": ">=",
  "☐": "[ ]",
};

/** Invisible format characters: soft hyphen, joiners, direction marks, variation selectors, BOM. */
const INVISIBLE = /^[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufe00-\ufe0f\ufeff]$/;

export type CleanText = { text: string; replaced: boolean };

export function cleanText(input: string, hasGlyph: (codePoint: number) => boolean): CleanText {
  let source = input.replace(/\r\n?/g, "\n").normalize("NFC");
  if (source.length > MAX_TEXT_LENGTH) source = `${source.slice(0, MAX_TEXT_LENGTH)}… [shortened]`;

  let output = "";
  let replaced = false;
  let inUnsupportedRun = false;
  // Spaces seen inside an unsupported run; kept only if drawable text follows.
  let pendingSpaces = "";

  for (const raw of source) {
    for (const char of SUBSTITUTES[raw] ?? raw) {
      if (char !== "\n" && INVISIBLE.test(char)) continue;
      const code = char.codePointAt(0) as number;
      const drawable =
        char === "\n" || (DRAWABLE_RANGES.some(([from, to]) => code >= from && code <= to) && hasGlyph(code));
      if (!drawable) {
        replaced = true;
        pendingSpaces = "";
        if (!inUnsupportedRun) output += UNSUPPORTED_PLACEHOLDER;
        inUnsupportedRun = true;
      } else if (inUnsupportedRun && char === " ") {
        pendingSpaces += char;
      } else {
        output += pendingSpaces + char;
        pendingSpaces = "";
        inUnsupportedRun = false;
      }
    }
  }
  return { text: output + pendingSpaces, replaced };
}

/**
 * Greedy word wrap that keeps the writer's line breaks. A word wider than the
 * line (a long URL, an unbroken label) is broken between characters.
 */
export function wrapText(text: string, maxWidth: number, measure: (value: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const candidate = line === "" ? word : `${line} ${word}`;
      if (measure(candidate) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line !== "") lines.push(line);
      line = "";
      if (measure(word) <= maxWidth) {
        line = word;
        continue;
      }
      for (const char of word) {
        if (line !== "" && measure(line + char) > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * Column widths for a table. `natural` is the width a column needs to avoid
 * wrapping and `minimum` the narrowest it can be without breaking a word or an
 * amount. Spare width goes to the first (label) column.
 */
export function columnWidths(natural: number[], minimum: number[], available: number): number[] {
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const naturalTotal = sum(natural);
  if (naturalTotal <= available) {
    return natural.map((width, index) => (index === 0 ? width + available - naturalTotal : width));
  }
  const floor = minimum.map((width, index) => Math.min(width, natural[index]));
  const floorTotal = sum(floor);
  if (floorTotal >= available) return floor.map((width) => (width * available) / floorTotal);
  const share = (available - floorTotal) / (naturalTotal - floorTotal);
  return floor.map((width, index) => width + (natural[index] - width) * share);
}
