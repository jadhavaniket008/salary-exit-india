import { inflateSync } from "node:zlib";
import fontkit from "@pdf-lib/fontkit";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 30_000 });
import { MAX_AMOUNT } from "@/lib/financial/money";
import { buildOfferComparisonReport, buildPayslipReport, buildRelocationReport } from "@/lib/reports/builders";
import { buildSampleReports } from "@/lib/reports/examples";
import { reportFileName } from "@/lib/reports/file-name";
import { formatReportValue, type Report } from "@/lib/reports/model";
import { renderReportPdf } from "@/lib/reports/pdf";
import { loadReportFonts, type ReportFonts } from "@/lib/reports/pdf-fonts";
import {
  cleanText,
  columnWidths,
  MAX_TEXT_LENGTH,
  UNSUPPORTED_PLACEHOLDER,
  wrapText,
} from "@/lib/reports/pdf-text";

const meta = { reportDate: "2026-12-31", illustrative: true };
const samples = buildSampleReports(meta.reportDate);
const MARGIN = 42;

type Item = { str: string; x: number; y: number; width: number };
type ParsedPage = { width: number; height: number; items: Item[]; text: string };

async function parse(bytes: Uint8Array): Promise<ParsedPage[]> {
  // pdfjs takes ownership of the buffer, so give it a copy.
  const task = getDocument({ data: bytes.slice(), verbosity: 0 });
  const pdf = await task.promise;
  const pages: ParsedPage[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items = content.items.flatMap((item) =>
      "str" in item && item.str.trim()
        ? [{ str: item.str, x: item.transform[4] as number, y: item.transform[5] as number, width: item.width }]
        : []
    );
    pages.push({ width: viewport.width, height: viewport.height, items, text: items.map((i) => i.str).join(" ") });
  }
  await task.destroy();
  return pages;
}

const squash = (value: string) => value.replace(/\s+/g, "");
const allText = (pages: ParsedPage[]) => squash(pages.map((page) => page.text).join(" "));

/** Same-baseline text runs must not horizontally intersect (catches label/value collisions). */
function assertNoHorizontalOverlap(pages: ParsedPage[], minGap = 2) {
  const lineBand = 2.5;
  for (const page of pages) {
    const byY = new Map<number, Item[]>();
    for (const item of page.items) {
      if (!item.str.trim() || item.width <= 0) continue;
      const key = Math.round(item.y / lineBand) * lineBand;
      const group = byY.get(key) ?? [];
      group.push(item);
      byY.set(key, group);
    }
    for (const items of byY.values()) {
      if (items.length < 2) continue;
      const sorted = [...items].sort((a, b) => a.x - b.x);
      for (let index = 0; index < sorted.length - 1; index++) {
        const left = sorted[index];
        const right = sorted[index + 1];
        const leftRight = left.x + left.width;
        if (leftRight > right.x + minGap) {
          throw new Error(
            `overlap on page: "${left.str}" (${left.x.toFixed(1)}+${left.width.toFixed(1)}) vs "${right.str}" (${right.x.toFixed(1)}+${right.width.toFixed(1)})`
          );
        }
      }
    }
  }
}

let fonts: ReportFonts;
const render = (report: Report) => renderReportPdf(report, { fonts });

beforeAll(async () => {
  fonts = await loadReportFonts();
});

/** Outlines of every glyph in the font programs embedded in a PDF. */
async function embeddedOutlines(bytes: Uint8Array): Promise<Set<string>[]> {
  const doc = await PDFDocument.load(bytes);
  const programs: Set<string>[] = [];
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFDict) || object instanceof PDFArray) continue;
    const ref = object.get(PDFName.of("FontFile2"));
    if (!(ref instanceof PDFRef)) continue;
    const stream = doc.context.lookup(ref) as PDFRawStream;
    const font = fontkit.create(new Uint8Array(inflateSync(stream.getContents())));
    const outlines = new Set<string>();
    for (let id = 0; id < font.numGlyphs; id++) outlines.add(font.getGlyph(id).path.toSVG());
    programs.push(outlines);
  }
  return programs;
}

describe("renderReportPdf: every template", () => {
  it("covers all nine templates", () => {
    expect(new Set(samples.map((report) => report.type)).size).toBe(9);
  });

  it.each(samples.map((report) => [report.type, report] as const))("%s", async (_type, report) => {
    const bytes = await render(report);
    expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe("%PDF-");
    const pages = await parse(bytes);
    assertNoHorizontalOverlap(pages);
    const text = allText(pages);

    pages.forEach((page, index) => {
      expect(page.width).toBeCloseTo(595.28, 1);
      expect(page.height).toBeCloseTo(841.89, 1);
      const own = squash(page.text);
      expect(own).toContain(squash(`Page ${index + 1} of ${pages.length}`));
      expect(own).toContain(squash("Tax Year 2026–27"));
      expect(own).toContain(squash(`Rules version ${report.calculationVersion}`));
      expect(own).toContain(squash("Estimate only — not tax, legal or financial advice."));
    });
    for (const expected of [
      report.title,
      "Illustrative — fictional data",
      "They are not tax filing, legal or financial advice.",
      ...report.summary.map((row) => formatReportValue(row.value)),
      ...report.tables.flatMap((table) => table.rows.flatMap((row) => [row.label, ...row.cells.map(formatReportValue)])),
      ...report.bars.map((group) => group.title),
      ...report.assumptions,
      ...report.checklist,
      ...report.limitations,
      ...report.documents.flatMap((document) => [document.title, ...document.body.split("\n")]),
    ]) {
      expect(text).toContain(squash(expected));
    }
    expect(text).toContain("₹");
    expect(text).not.toContain(squash(UNSUPPORTED_PLACEHOLDER));
  });
});

describe("renderReportPdf: embedded glyphs", () => {
  // Text extraction succeeds even when glyphs are blank, so compare the outlines themselves.
  it("embeds the true outline for every character it prints, including ₹", async () => {
    const bytes = await render(samples[0]);
    const printed = new Set((await parse(bytes)).flatMap((page) => [...page.text]).filter((c) => c.trim()));
    const programs = await embeddedOutlines(bytes);
    expect(programs).toHaveLength(2);
    const originals = [fonts.regular, fonts.bold].map((data) => fontkit.create(data));

    expect(printed.has("₹")).toBe(true);
    for (const char of printed) {
      const code = char.codePointAt(0) as number;
      const found = originals.some((font) => {
        const outline = font.glyphForCodePoint(code).path.toSVG();
        return outline !== "" && programs.some((outlines) => outlines.has(outline));
      });
      expect(found, `outline for "${char}"`).toBe(true);
    }
  });

  it("subsets the fonts, keeping files small and output reproducible", async () => {
    const first = await render(samples[0]);
    const second = await render(samples[0]);
    expect(first.length).toBeLessThan(60_000);
    expect(Buffer.from(first).equals(Buffer.from(second))).toBe(true);
  });
});

describe("renderReportPdf: layout under stress", () => {
  const long = "A deliberately long fictional component label that must wrap inside its column";
  const lines = Array.from({ length: 70 }, (_, index) => ({
    label: `start${index}x ${index % 3 === 0 ? `${long} ${long}` : "Allowance"} end${index}x`,
    amount: index % 4 === 0 ? MAX_AMOUNT : index,
    explanation: index % 5 === 0 ? `${long}. ${long}. ${long}.` : "Short note.",
  }));
  const report = buildPayslipReport(
    { payPeriodLabel: "Unbroken".repeat(40), earnings: lines, deductions: lines.slice(0, 10) },
    meta
  );

  const inside = (pages: ParsedPage[]) => {
    for (const page of pages) {
      for (const item of page.items) {
        expect(item.x, item.str).toBeGreaterThanOrEqual(MARGIN - 0.5);
        expect(item.x + item.width, item.str).toBeLessThanOrEqual(page.width - MARGIN + 0.5);
        expect(item.y, item.str).toBeGreaterThan(20);
        expect(item.y, item.str).toBeLessThan(page.height - 20);
      }
    }
  };

  it("spans pages, repeats table headers and never splits a row", async () => {
    const pages = await parse(await render(report));
    expect(pages.length).toBeGreaterThanOrEqual(3);
    inside(pages);

    const continued = pages.filter((page) => page.text.includes("Earnings (continued)"));
    expect(continued.length).toBeGreaterThanOrEqual(1);
    for (const page of continued) expect(page.text).toMatch(/Item\s+Amount\s+What it is/);

    lines.forEach((_, index) => {
      const startsOn = pages.findIndex((page) => page.text.includes(`start${index}x`));
      expect(startsOn).toBeGreaterThanOrEqual(0);
      expect(pages[startsOn].text).toContain(`end${index}x`);
    });
  });

  it("keeps amounts up to MAX_AMOUNT whole and inside the page", async () => {
    const huge = buildOfferComparisonReport(
      {
        regime: "new",
        offers: ["First offer", "Second offer", "Third offer"].map((label) => ({
          label: `${label} ${long}`,
          annualCtc: MAX_AMOUNT,
          joiningBonus: MAX_AMOUNT,
        })),
      },
      meta
    );
    const pages = await parse(await render(huge));
    inside(pages);
    assertNoHorizontalOverlap(pages);
    const items = pages.flatMap((page) => page.items.map((item) => item.str));
    expect(items.filter((item) => item === "₹10,00,00,00,000").length).toBeGreaterThanOrEqual(6);
  });

  it("does not let long summary labels overlap their values", async () => {
    const longLabel =
      "A deliberately very long fictional component label that keeps going to force wrapping inside the first column of the table and beyond";
    const unbroken = "UnbrokenFictionalIdentifier".repeat(8);
    const report = buildOfferComparisonReport(
      {
        regime: "new",
        offers: [
          { label: `Offer ${longLabel}`, annualCtc: MAX_AMOUNT, variableTarget: MAX_AMOUNT / 2, joiningBonus: MAX_AMOUNT },
          { label: unbroken.slice(0, 60), annualCtc: MAX_AMOUNT, joiningBonus: MAX_AMOUNT },
          { label: "Offer C", annualCtc: 100, joiningBonus: 0 },
        ],
      },
      meta
    );
    const pages = await parse(await render(report));
    inside(pages);
    assertNoHorizontalOverlap(pages);
    const text = allText(pages);
    expect(text).toContain(squash(longLabel));
    expect(text).toContain("₹");
  });

  it("puts each source URL on wrapped lines without overlapping labels", async () => {
    const report = samples.find((sample) => sample.type === "negotiation-pack");
    expect(report).toBeDefined();
    const pages = await parse(await render(report!));
    assertNoHorizontalOverlap(pages);
    const last = pages[pages.length - 1];
    const urls = last.items.filter((item) => item.str.includes("incometaxindia") || item.str.includes("pib.gov"));
    expect(urls.length).toBeGreaterThanOrEqual(1);
    expect(urls.every((item) => item.width <= last.width - MARGIN * 2 + 4)).toBe(true);
  });

  it("splits only what is taller than a page", async () => {
    const giant = buildPayslipReport(
      {
        payPeriodLabel: "December 2026",
        earnings: [{ label: "Basic", amount: 1, explanation: `${"word ".repeat(1_500)}finalword` }],
        deductions: [],
      },
      meta
    );
    const pages = await parse(await render(giant));
    inside(pages);
    expect(allText(pages)).toContain("finalword");
  });
});

describe("renderReportPdf: unsupported input", () => {
  it("replaces Indian scripts and emoji with a stated placeholder instead of failing", async () => {
    const report = buildRelocationReport(
      {
        currentLabel: "पुणे क्षेत्र द्वारा",
        proposedLabel: "Zürich 🏔️",
        currentMonthlyTakeHome: 1,
        proposedMonthlyTakeHome: 2,
        currentMonthlyCosts: [{ label: "தமிழ் العربية 中文", amount: 1 }],
        proposedMonthlyCosts: [{ label: "Rent 👨‍👩‍👧 → flat", amount: 1 }],
        oneOffCosts: [{ label: "Ελληνικά Русский café\u200b\u202e", amount: 1 }],
      },
      meta
    );
    const text = allText(await parse(await render(report)));
    expect(text).toContain(squash(UNSUPPORTED_PLACEHOLDER));
    expect(text).toContain(squash("Zürich [unsupported text]"));
    expect(text).toContain(squash("Rent [unsupported text] -> flat"));
    expect(text).toContain(squash("Ελληνικά Русский café"));
    expect(text).toContain(squash("some characters cannot be printed"));
    expect(text).not.toMatch(/[\u0900-\u097f]/);
  });

  it("prints n/a for a non-finite number and copes with empty tables", async () => {
    const report: Report = {
      ...samples[0],
      summary: [{ label: "Broken figure", value: { kind: "inr", value: Number.NaN } }],
      tables: [{ title: "Empty table", columns: ["Amount"], rows: [] }],
      bars: [{ title: "Broken bars", bars: [{ label: "Bad", value: Number.POSITIVE_INFINITY }] }],
    };
    const text = allText(await parse(await render(report)));
    expect(text).toContain("Brokenfiguren/a");
    expect(text).toContain("Noentries.");
  });
});

describe("pdf text helpers", () => {
  it("substitutes, strips and shortens", () => {
    const all = () => true;
    expect(cleanText("a\tb → c\u200d\ufe0f", all)).toEqual({ text: "a b -> c", replaced: false });
    expect(cleanText("x वेतन विवरण y", all)).toEqual({ text: `x ${UNSUPPORTED_PLACEHOLDER} y`, replaced: true });
    expect(cleanText("a".repeat(MAX_TEXT_LENGTH + 5), all).text.endsWith("… [shortened]")).toBe(true);
  });

  it("wraps words, keeps line breaks and breaks over-long words", () => {
    const measure = (value: string) => value.length;
    expect(wrapText("one two three\n\nabcdefghij", 7, measure)).toEqual(["one two", "three", "", "abcdefg", "hij"]);
  });

  it("shares width without going over", () => {
    const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
    expect(columnWidths([100, 50], [40, 50], 500)).toEqual([450, 50]);
    expect(sum(columnWidths([400, 80, 80], [100, 80, 80], 300))).toBeCloseTo(300, 6);
    expect(sum(columnWidths([400, 300], [350, 300], 500))).toBeCloseTo(500, 6);
  });

  it("names files from the template and date only", () => {
    expect(reportFileName(samples[0])).toBe("salaryexit-salary-breakdown-sample-2026-12-31.pdf");
  });
});
