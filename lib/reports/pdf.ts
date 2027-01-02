/**
 * A4 PDF renderer for the typed `Report` model, using pdf-lib. The same
 * function runs in Node (fulfilment) and in the browser (load it with a dynamic
 * `import()` on user action: it is large).
 */

import { PDFDocument, PDFString, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import {
  formatReportDate,
  formatReportValue,
  inr,
  type Report,
  type ReportRow,
  type ReportTable,
  type ReportValue,
} from "./model";
import { loadReportFonts, reportFontkit, type ReportFonts } from "./pdf-fonts";
import { cleanText, columnWidths, UNSUPPORTED_PLACEHOLDER, wrapText } from "./pdf-text";

export type RenderReportPdfOptions = {
  /** Font files to embed. Loaded automatically when omitted. */
  fonts?: ReportFonts;
};

const PAGE = { width: 595.28, height: 841.89 };
const MARGIN_X = 42;
const CONTENT_WIDTH = PAGE.width - MARGIN_X * 2;
const CONTENT_TOP = PAGE.height - 52;
const CONTENT_BOTTOM = 62;
const PAGE_BODY = CONTENT_TOP - CONTENT_BOTTOM;
/** A row or paragraph longer than this is sliced so that it can cross pages. */
const MAX_CHUNK_LINES = 40;
/** Sections up to this height move to the next page instead of splitting. */
const KEEP_TOGETHER = PAGE_BODY * 0.4;
const SECTION_GAP = 14;

const INK = rgb(0.102, 0.098, 0.09);
const MUTED = rgb(0.361, 0.357, 0.341);
const RULE = rgb(0.86, 0.855, 0.835);
const SHADE = rgb(0.961, 0.961, 0.949);
const ACCENT = rgb(0.102, 0.42, 0.271);
const WARNING = rgb(0.573, 0.251, 0.055);
const LINK = rgb(0.118, 0.251, 0.686);

type Style = { font: PDFFont; size: number; color: RGB };
type Align = "left" | "right";
/** An unsplittable piece of the page. `draw` receives the y of its top edge. */
type Chunk = { height: number; draw: (top: number) => void };

const lineHeight = (size: number) => size * 1.42;

function valueText(value: ReportValue): string {
  if (value.kind !== "text" && value.value !== null && !Number.isFinite(value.value)) return "n/a";
  return formatReportValue(value);
}

function slices<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let start = 0; start < items.length; start += size) out.push(items.slice(start, start + size));
  return out.length ? out : [[]];
}

class Layout {
  private page!: PDFPage;
  private y = CONTENT_TOP;
  readonly pages: PDFPage[] = [];
  replaced = false;

  constructor(
    private readonly doc: PDFDocument,
    readonly regular: PDFFont,
    readonly bold: PDFFont
  ) {
    this.characters = new Set(regular.getCharacterSet());
    this.newPage();
  }

  private readonly characters: Set<number>;
  private readonly widths = new Map<PDFFont, Map<string, number>>();

  style(size: number, color: RGB = INK, bold = false): Style {
    return { font: bold ? this.bold : this.regular, size, color };
  }

  clean(text: string): string {
    const result = cleanText(text, (code) => this.characters.has(code));
    this.replaced ||= result.replaced;
    return result.text;
  }

  /** Sum of glyph advances, which is exactly how pdf-lib places the text (no kerning, no ligatures). */
  width(text: string, style: Style): number {
    let cache = this.widths.get(style.font);
    if (!cache) this.widths.set(style.font, (cache = new Map()));
    let total = 0;
    for (const char of text) {
      let advance = cache.get(char);
      if (advance === undefined) cache.set(char, (advance = style.font.widthOfTextAtSize(char, 1000)));
      total += advance;
    }
    return (total * style.size) / 1000;
  }

  /** Clean and wrap a string. */
  wrap(text: string, style: Style, width: number): string[] {
    return wrapText(this.clean(text), width, (value) => this.width(value, style));
  }

  private newPage() {
    this.page = this.doc.addPage([PAGE.width, PAGE.height]);
    this.pages.push(this.page);
    this.y = CONTENT_TOP;
  }

  /** Draw wrapped lines inside a box whose top-left corner is (x, top). */
  text(lines: string[], x: number, top: number, style: Style, align: Align = "left", width = 0) {
    lines.forEach((line, index) => {
      if (!line) return;
      this.page.drawText(line, {
        x: align === "right" ? x + width - this.width(line, style) : x,
        y: top - index * lineHeight(style.size) - style.size * 1.05,
        size: style.size,
        font: style.font,
        color: style.color,
      });
    });
  }

  /** One wrapped line per row, so left/right columns on the same row share a baseline. */
  private textRow(
    left: string | undefined,
    right: string | undefined,
    top: number,
    leftStyle: Style,
    rightStyle: Style,
    leftWidth: number,
    rightWidth: number
  ) {
    const lh = lineHeight(leftStyle.size);
    if (left) this.text([left], MARGIN_X, top, leftStyle, "left", leftWidth);
    if (right) {
      this.text([right], MARGIN_X + CONTENT_WIDTH - rightWidth, top, rightStyle, "right", rightWidth);
    }
    return lh;
  }

  /** Fit an amount on one row when possible; otherwise wrap inside the column. */
  private fitAmount(value: string, style: Style, columnWidth: number) {
    const inner = columnWidth;
    let used = style;
    const natural = this.width(value, style);
    if (natural > inner) used = { ...style, size: Math.max(6, (style.size * inner) / natural - 0.01) };
    const lines = this.wrap(value, used, inner + 0.01);
    return { style: used, lines };
  }

  rule(x: number, y: number, width: number, color: RGB = RULE, thickness = 0.6) {
    this.page.drawLine({ start: { x, y }, end: { x: x + width, y }, color, thickness });
  }

  box(x: number, y: number, width: number, height: number, options: { fill?: RGB; border?: RGB }) {
    this.page.drawRectangle({
      x,
      y,
      width,
      height,
      color: options.fill,
      borderColor: options.border,
      borderWidth: options.border ? 0.8 : 0,
    });
  }

  link(url: string, x: number, y: number, width: number, height: number) {
    if (!/^https?:\/\//i.test(url)) return;
    const { context } = this.doc;
    const annotation = context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [x, y, x + width, y + height],
      Border: [0, 0, 0],
      A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
    });
    this.page.node.addAnnot(context.register(annotation));
  }

  gap(height: number) {
    this.y -= height;
  }

  /** Place one chunk, moving to a new page first when it does not fit. */
  place(chunk: Chunk) {
    if (this.y - chunk.height < CONTENT_BOTTOM && this.y < CONTENT_TOP) this.newPage();
    chunk.draw(this.y);
    this.y -= chunk.height;
  }

  /**
   * A titled block. The title is never left at the foot of a page, and the title
   * and `header` (table column names) repeat on each continuation page.
   */
  section(title: string, chunks: Chunk[], options: { header?: Chunk; keep?: boolean } = {}) {
    if (chunks.length === 0) return;
    const heading = (suffix = ""): Chunk => {
      const style = this.style(12, INK, true);
      const lines = this.wrap(`${title}${suffix}`, style, CONTENT_WIDTH);
      const height = lines.length * lineHeight(style.size) + 4;
      return { height, draw: (top) => this.text(lines, MARGIN_X, top, style) };
    };
    const head = [heading(), ...(options.header ? [options.header] : [])];
    const headHeight = head.reduce((total, chunk) => total + chunk.height, 0);
    const total = headHeight + chunks.reduce((sum, chunk) => sum + chunk.height, 0);
    const together = total <= (options.keep ? PAGE_BODY : KEEP_TOGETHER);
    const needed = together ? total : headHeight + chunks[0].height;

    const atTop = this.y === CONTENT_TOP;
    if (!atTop && this.y - SECTION_GAP - needed < CONTENT_BOTTOM) this.newPage();
    else if (!atTop) this.gap(SECTION_GAP);

    head.forEach((chunk) => this.place(chunk));
    chunks.forEach((chunk) => {
      if (this.y - chunk.height < CONTENT_BOTTOM) {
        this.newPage();
        this.place(heading(" (continued)"));
        if (options.header) this.place(options.header);
      }
      this.place(chunk);
    });
  }

  /** Label on the left, value on the right. */
  rows(rows: ReportRow[]): Chunk[] {
    const labelStyle = this.style(9.5);
    const valueStyle = this.style(9.5, INK, true);
    const labelWidth = CONTENT_WIDTH * 0.56;
    const valueWidth = CONTENT_WIDTH - labelWidth - 12;
    return rows.flatMap((row) => {
      const labels = slices(this.wrap(row.label, labelStyle, labelWidth), MAX_CHUNK_LINES);
      const values = slices(this.wrap(valueText(row.value), valueStyle, valueWidth), MAX_CHUNK_LINES);
      return Array.from({ length: Math.max(labels.length, values.length) }, (_, part) => {
        const label = labels[part] ?? [];
        const value = values[part] ?? [];
        const stacked =
          label.length > 1 ||
          value.length > 1 ||
          (!!label[0] &&
            !!value[0] &&
            this.width(label[0], labelStyle) + this.width(value[0], valueStyle) > CONTENT_WIDTH - 16);
        const lh = lineHeight(9.5);
        const height =
          (stacked
            ? label.length * lh + (label.length && value.length ? 4 : 0) + value.length * lh
            : lh) + 6;
        return {
          height,
          draw: (top: number) => {
            let y = top - 3;
            if (stacked) {
              label.forEach((line) => {
                this.text([line], MARGIN_X, y, labelStyle, "left", labelWidth);
                y -= lh;
              });
              if (label.length && value.length) y -= 4;
              value.forEach((line) => {
                this.text([line], MARGIN_X + CONTENT_WIDTH - valueWidth, y, valueStyle, "right", valueWidth);
                y -= lh;
              });
            } else {
              y -= this.textRow(label[0], value[0], y, labelStyle, valueStyle, labelWidth, valueWidth);
            }
            this.rule(MARGIN_X, top - height, CONTENT_WIDTH);
          },
        };
      });
    });
  }

  table(table: ReportTable) {
    const size = 8.5;
    const padding = 5;
    const headStyle = this.style(size, INK, true);
    const bodyStyle = this.style(size);
    const count = table.columns.length + 1;
    const headers = ["Item", ...table.columns].map((value) => this.clean(value));
    const body = table.rows.map((row) => [
      { text: this.clean(row.label), numeric: false },
      ...table.columns.map((_, index) => {
        const cell = row.cells[index];
        return { text: cell ? this.clean(valueText(cell)) : "", numeric: cell !== undefined && cell.kind !== "text" };
      }),
    ]);
    const numeric = headers.map((_, column) => column > 0 && body.every((row) => row[column].numeric || !row[column].text));

    const longestWord = (value: string, style: Style) =>
      Math.max(0, ...value.split(/\s+/).map((word) => this.width(word, style)));
    const natural = headers.map((header, column) =>
      Math.min(
        CONTENT_WIDTH,
        Math.max(this.width(header, headStyle), ...body.map((row) => this.width(row[column].text, bodyStyle))) +
          padding * 2
      )
    );
    const minimum = headers.map((header, column) => {
      const headerWord = Math.min(longestWord(header, headStyle), 80);
      const widest = numeric[column]
        ? Math.max(headerWord, ...body.map((row) => this.width(row[column].text, bodyStyle)))
        : Math.max(headerWord, Math.min(110, Math.max(0, ...body.map((row) => longestWord(row[column].text, bodyStyle)))));
      return widest + padding * 2;
    });
    const widths = columnWidths(natural, minimum, CONTENT_WIDTH);
    const left = widths.map((_, column) => MARGIN_X + widths.slice(0, column).reduce((sum, width) => sum + width, 0));

    const fit = (value: string, column: number, style: Style, isAmount: boolean) => {
      const inner = widths[column] - padding * 2;
      return isAmount
        ? this.fitAmount(value, style, inner)
        : { style, lines: this.wrap(value, style, inner + 0.01) };
    };

    const rowChunks = (cells: string[], style: Style, isHeader: boolean): Chunk[] => {
      const fitted = cells.map((value, column) => fit(value, column, style, !isHeader && numeric[column]));
      const lineGrid = fitted.map((cell) => slices(cell.lines, MAX_CHUNK_LINES));
      const partCount = Math.max(...lineGrid.map((part) => part.length), 1);
      const parts = Array.from({ length: partCount }, (_, part) =>
        fitted.map((cell, column) => lineGrid[column][part] ?? [])
      );
      return parts.map((rows) => {
        const rowCount = Math.max(1, ...rows.map((lines) => lines.length));
        const height = rowCount * lineHeight(size) + 6;
        return {
          height,
          draw: (top: number) => {
            if (isHeader) this.box(MARGIN_X, top - height, CONTENT_WIDTH, height, { fill: SHADE });
            for (let row = 0; row < rowCount; row++) {
              const lineTop = top - 3 - row * lineHeight(size);
              for (let column = 0; column < count; column++) {
                const line = rows[column][row];
                if (!line) continue;
                const inner = widths[column] - padding * 2;
                this.text(
                  [line],
                  left[column] + padding,
                  lineTop,
                  fitted[column].style,
                  numeric[column] ? "right" : "left",
                  inner
                );
              }
            }
            this.rule(MARGIN_X, top - height, CONTENT_WIDTH);
          },
        };
      });
    };

    const headerParts = rowChunks(headers, headStyle, true);
    const chunks = table.rows.length ? body.flatMap((row) => rowChunks(row.map((c) => c.text), bodyStyle, false)) : [];
    if (chunks.length === 0) chunks.push(...this.paragraph("No entries.", this.style(size, MUTED)));
    if (table.note) chunks.push(...this.paragraph(table.note, this.style(size, MUTED), { top: 3 }));
    this.section(table.title, chunks, { header: headerParts[0] });
  }

  /** Wrapped text; each chunk holds at most `perChunk` lines. */
  paragraph(
    text: string,
    style: Style,
    options: { indent?: number; top?: number; bottom?: number; perChunk?: number } = {}
  ): Chunk[] {
    const { indent = 0, top: before = 0, bottom: after = 2, perChunk = MAX_CHUNK_LINES } = options;
    const parts = slices(this.wrap(text, style, CONTENT_WIDTH - indent), perChunk);
    return parts.map((lines, index) => {
      const head = index === 0 ? before : 0;
      const height = head + lines.length * lineHeight(style.size) + (index === parts.length - 1 ? after : 0);
      return { height, draw: (top) => this.text(lines, MARGIN_X + indent, top - head, style) };
    });
  }

  list(items: string[], marker: "bullet" | "checkbox"): Chunk[] {
    const style = this.style(9.5);
    return items.flatMap((item) =>
      this.paragraph(item, style, { indent: 14, bottom: 3 }).map((chunk, part) => ({
        height: chunk.height,
        draw: (top: number) => {
          if (part === 0 && marker === "bullet") this.text(["•"], MARGIN_X + 3, top, style);
          if (part === 0 && marker === "checkbox") {
            this.box(MARGIN_X + 1, top - 11.5, 7.5, 7.5, { border: MUTED });
          }
          chunk.draw(top);
        },
      }))
    );
  }

  /** Source name with its clickable address underneath. */
  sources(sources: Report["sources"]): Chunk[] {
    const labelStyle = this.style(9);
    const urlStyle = this.style(8.5, LINK);
    return sources.map((source) => {
      const labelLines = this.wrap(source.label, labelStyle, CONTENT_WIDTH).slice(0, MAX_CHUNK_LINES);
      const urlLines = this.wrap(source.url, urlStyle, CONTENT_WIDTH).slice(0, MAX_CHUNK_LINES);
      const labelHeight = labelLines.length * lineHeight(labelStyle.size);
      const urlHeight = urlLines.length * lineHeight(urlStyle.size);
      const gap = labelLines.length > 0 ? lineHeight(labelStyle.size) * 0.35 : 0;
      return {
        height: labelHeight + gap + urlHeight + 10,
        draw: (top: number) => {
          this.text(labelLines, MARGIN_X, top, labelStyle);
          const urlTop = top - labelHeight - gap;
          this.text(urlLines, MARGIN_X, urlTop, urlStyle);
          const linkWidth = Math.max(0, ...urlLines.map((line) => this.width(line, urlStyle)));
          this.link(source.url, MARGIN_X, urlTop - urlHeight, linkWidth, urlHeight);
        },
      };
    });
  }

  /** A letter, line by line with a side rule, never leaving one line alone on a page. */
  letter(body: string): Chunk[] {
    const style = this.style(9.5);
    const lines = this.wrap(body, style, CONTENT_WIDTH - 14);
    const groups =
      lines.length <= 6
        ? [lines]
        : [lines.slice(0, 3), ...lines.slice(3, -3).map((line) => [line]), lines.slice(-3)];
    return groups.map((group) => {
      const height = group.length * lineHeight(style.size);
      return {
        height,
        draw: (top: number) => {
          // Overlap by a fraction so the rule reads as one line between chunks.
          this.box(MARGIN_X, top - height - 0.6, 2, height + 0.6, { fill: RULE });
          this.text(group, MARGIN_X + 14, top, style);
        },
      };
    });
  }

  bars(bars: { label: string; value: number }[]): Chunk[] {
    const labelStyle = this.style(9);
    const valueStyle = this.style(9, INK, true);
    const gap = 10;
    const valueColumn = Math.min(
      CONTENT_WIDTH * 0.44,
      Math.max(80, ...bars.map((bar) => this.width(this.clean(valueText(inr(bar.value))), valueStyle)))
    );
    const labelColumn = CONTENT_WIDTH - valueColumn - gap;
    const max = Math.max(1, ...bars.map((bar) => (Number.isFinite(bar.value) ? Math.abs(bar.value) : 0)));
    const lh = lineHeight(9);
    return bars.map((bar) => {
      const value = this.clean(valueText(inr(bar.value)));
      const fitted = this.fitAmount(value, valueStyle, valueColumn);
      const labelLines = this.wrap(bar.label, labelStyle, labelColumn).slice(0, MAX_CHUNK_LINES);
      const valueLines = fitted.lines.slice(0, MAX_CHUNK_LINES);
      const gap = labelLines.length && valueLines.length ? 4 : 0;
      const textHeight = labelLines.length * lh + gap + valueLines.length * lh;
      const share = Number.isFinite(bar.value) ? Math.abs(bar.value) / max : 0;
      return {
        height: textHeight + 14,
        draw: (top: number) => {
          let y = top;
          if (labelLines.length) {
            this.text(labelLines, MARGIN_X, y, labelStyle);
            y -= labelLines.length * lh + gap;
          }
          if (valueLines.length) {
            this.text(valueLines, MARGIN_X + CONTENT_WIDTH - valueColumn, y, fitted.style, "right", valueColumn);
          }
          this.box(MARGIN_X, top - textHeight - 8, CONTENT_WIDTH, 6, { fill: SHADE });
          if (share > 0) {
            this.box(MARGIN_X, top - textHeight - 8, Math.max(1, CONTENT_WIDTH * share), 6, {
              fill: bar.value < 0 ? WARNING : ACCENT,
            });
          }
        },
      };
    });
  }

  /** Cover block: title, dates and versions, illustrative mark and disclaimer. */
  cover(report: Report) {
    const title = this.style(20, INK, true);
    this.paragraph(report.title, title, { bottom: 4 }).forEach((chunk) => this.place(chunk));
    const meta = this.style(9, MUTED);
    for (const line of [
      `Report date: ${formatReportDate(report.reportDate)} · ${report.financialYear}`,
      `Calculation and rules version: ${report.calculationVersion}`,
    ]) {
      this.paragraph(line, meta, { bottom: 0 }).forEach((chunk) => this.place(chunk));
    }

    if (report.illustrative) {
      const style = this.style(9.5, WARNING, true);
      const label = "Illustrative — fictional data";
      const width = this.width(label, style) + 16;
      this.gap(8);
      this.place({
        height: 20,
        draw: (top) => {
          this.box(MARGIN_X, top - 20, width, 20, { border: WARNING });
          this.text([label], MARGIN_X + 8, top - 3, style);
        },
      });
    }

    const notice = this.style(9, INK);
    const lines = this.wrap(
      "Estimate, not advice. These figures are estimates for planning. They are not tax filing, legal or financial advice. Your employer’s payroll, written policy and offer letter take precedence.",
      notice,
      CONTENT_WIDTH - 20
    );
    const height = lines.length * lineHeight(notice.size) + 12;
    this.gap(10);
    this.place({
      height,
      draw: (top) => {
        this.box(MARGIN_X, top - height, CONTENT_WIDTH, height, { fill: SHADE });
        this.text(lines, MARGIN_X + 10, top - 6, notice);
      },
    });
  }

  /** Running header and footer, drawn once the page count is known. */
  decorate(report: Report) {
    const brand = this.style(8.5, ACCENT, true);
    const small = this.style(7.5, MUTED);
    const suffix = report.illustrative ? " · Illustrative" : "";
    let title = this.clean(report.title).replace(/\n/g, " ");
    const room = CONTENT_WIDTH - 120;
    if (this.width(title + suffix, small) > room) {
      while (title && this.width(`${title}…${suffix}`, small) > room) title = title.slice(0, -1);
      title = `${title}…`;
    }
    const versions = this.wrap(
      `${report.financialYear} · Rules version ${report.calculationVersion}`,
      small,
      CONTENT_WIDTH - 80
    ).slice(0, 2);

    this.pages.forEach((page, index) => {
      this.page = page;
      this.text(["SalaryExit India"], MARGIN_X, PAGE.height - 20, brand);
      this.text([title + suffix], MARGIN_X, PAGE.height - 21, small, "right", CONTENT_WIDTH);
      this.rule(MARGIN_X, PAGE.height - 36, CONTENT_WIDTH);
      this.rule(MARGIN_X, 48, CONTENT_WIDTH);
      this.text(["Estimate only — not tax, legal or financial advice."], MARGIN_X, 45, small);
      this.text(versions, MARGIN_X, 34, small);
      this.text([`Page ${index + 1} of ${this.pages.length}`], MARGIN_X, 45, small, "right", CONTENT_WIDTH);
    });
  }
}

export async function renderReportPdf(report: Report, options: RenderReportPdfOptions = {}): Promise<Uint8Array> {
  const fonts = options.fonts ?? (await loadReportFonts());
  const doc = await PDFDocument.create();
  doc.registerFontkit(reportFontkit);
  // A fixed subset name keeps output reproducible; ligatures are off so copied text matches.
  const embed = (bytes: Uint8Array, name: string) =>
    doc.embedFont(bytes, { subset: true, customName: name, features: { liga: false } });
  const [regular, bold] = await Promise.all([
    embed(fonts.regular, "SEXRPT+NotoSans-Regular"),
    embed(fonts.bold, "SEXRPT+NotoSans-Bold"),
  ]);

  const layout = new Layout(doc, regular, bold);
  layout.cover(report);
  layout.section("Summary", layout.rows(report.summary));
  layout.section("Inputs", layout.rows(report.inputs));
  report.tables.forEach((table) => layout.table(table));
  report.bars.forEach((group) => layout.section(group.title, layout.bars(group.bars)));
  report.scenarios.forEach((scenario) =>
    layout.section(
      `Scenario: ${scenario.name}`,
      [...layout.paragraph(scenario.description, layout.style(9, MUTED)), ...layout.rows(scenario.rows)],
      { keep: true }
    )
  );
  layout.section("Assumptions", layout.list(report.assumptions, "bullet"));
  layout.section("Checklist", layout.list(report.checklist, "checkbox"));
  report.documents.forEach((document) => layout.section(document.title, layout.letter(document.body)));
  const limitations = layout.list(report.limitations, "bullet");
  const sourceChunks = layout.sources(report.sources);

  const closingStyle = layout.style(9, MUTED);
  const closing = layout.paragraph(`Support: ${report.supportContact}`, closingStyle, { top: 4 });
  if (layout.replaced) {
    closing.push(
      ...layout.paragraph(
        `Note: some characters cannot be printed in this PDF and are shown as “${UNSUPPORTED_PLACEHOLDER}”. Latin, Greek and Cyrillic text is supported; Indian scripts and emoji are not.`,
        closingStyle
      )
    );
  }

  if (sourceChunks.length) {
    layout.section("Limitations", limitations);
    layout.section("Sources", [...sourceChunks, ...closing], { keep: true });
  } else {
    layout.section("Limitations", [...limitations, ...closing]);
  }
  layout.decorate(report);

  const date = new Date(`${report.reportDate}T00:00:00Z`);
  doc.setTitle(`${layout.clean(report.title)}${report.illustrative ? " (illustrative)" : ""} — SalaryExit India`);
  doc.setAuthor("SalaryExit India");
  doc.setSubject(`Estimate, not tax or legal advice. ${report.financialYear}`);
  doc.setCreator("SalaryExit India");
  doc.setProducer("SalaryExit India (pdf-lib)");
  doc.setLanguage("en-IN");
  doc.setCreationDate(date);
  doc.setModificationDate(date);
  return doc.save();
}
