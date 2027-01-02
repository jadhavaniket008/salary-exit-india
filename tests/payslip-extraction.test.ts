import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { unconfirmedFields } from "@/lib/financial/payslip/confidence";
import { extractPayslip, NOT_A_PAYSLIP_MESSAGE } from "@/lib/financial/payslip/extract";
import { classifyPayslipFile, MAX_PDF_BYTES } from "@/lib/financial/payslip/file";
import { buildRows, pdfTextItem, type TextItem } from "@/lib/financial/payslip/layout";
import { parsePayslipText } from "@/lib/financial/payslip/parse";
import truth from "../e2e/fixtures/payslips/ground-truth.json";

// Every fixture and figure here is synthetic. See scripts/generate-payslip-fixtures.mjs.

const fixtures = path.resolve(__dirname, "../e2e/fixtures/payslips");
const read = (name: string) => new Uint8Array(readFileSync(path.join(fixtures, name)));

/** The same reading the browser does, run with pdf.js in Node. */
async function pagesOf(name: string, password?: string): Promise<TextItem[][]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const fonts = `${pathToFileURL(path.resolve("node_modules/pdfjs-dist/standard_fonts")).href}/`;
  const task = pdfjs.getDocument({ data: read(name), password, standardFontDataUrl: fonts, verbosity: 0 });
  try {
    const document = await task.promise;
    const pages: TextItem[][] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      pages.push(
        content.items.flatMap((item) => {
          if (!("str" in item)) return [];
          const matrix = pdfjs.Util.transform(viewport.transform, item.transform);
          return pdfTextItem(item.str, matrix, item.width, viewport) ?? [];
        })
      );
    }
    return pages;
  } finally {
    await task.destroy();
  }
}

/** One text run, 10pt high. */
const at = (str: string, x: number, y: number, extra: Partial<TextItem> = {}): TextItem => ({
  str,
  x,
  y,
  width: str.length * 5,
  height: 10,
  ...extra,
});

describe("extraction from the synthetic text PDFs", () => {
  const textFixtures = Object.entries(truth).filter(([, spec]) => !("ocr" in spec) && !("hard" in spec));

  it.each(textFixtures)(
    "reads %s exactly",
    async (name, spec) => {
      const pages = await pagesOf(name, "password" in spec ? spec.password : undefined);
      expect(extractPayslip(pages, "pdf").values).toEqual(spec.fields);
    },
    45_000
  );

  // The hard layouts are known to be read only in part. What matters is that nothing
  // wrong is filled in without being flagged for confirmation.
  it("misses fields on abbreviated labels but flags the combined Basic and DA line", async () => {
    const parsed = extractPayslip(await pagesOf("hard-abbreviated.pdf"), "pdf");
    expect(parsed.values).toEqual({
      basic: 55_000,
      hra: 22_000,
      specialAllowance: 11_400,
      professionalTax: 200,
      incomeTax: 6_200,
    });
    expect(parsed.fields.basic?.level).toBe("low");
  });

  it("fills nothing from a sideways table instead of guessing", async () => {
    const parsed = extractPayslip(await pagesOf("hard-horizontal.pdf"), "pdf");
    expect(parsed.values).toEqual({});
  });

  it("treats a combined label the same way in pasted text", () => {
    const parsed = parsePayslipText("Basic & DA 55,000\nIncome Tax / TDS 900");
    expect(parsed.values).toEqual({ basic: 55_000, incomeTax: 900 });
    expect(parsed.fields.basic?.level).toBe("low");
    expect(parsed.fields.incomeTax?.level).toBe("high");
  });

  it("does not take a year-to-date or rate figure as this month", async () => {
    const parsed = extractPayslip(await pagesOf("ytd-columns.pdf"), "pdf");
    expect(parsed.values.bonus).toBeUndefined();
    expect(parsed.values.basic).toBe(70_000);
    expect(parsed.warnings.join(" ")).toContain("only a rate or year-to-date figure");
  });

  it("ignores the annual tax computation page", async () => {
    const parsed = extractPayslip(await pagesOf("multi-page.pdf"), "pdf");
    expect(parsed.values.incomeTax).toBe(32_500);
    expect(parsed.values.basic).toBe(90_000);
  });

  it("never returns identifiers from a PDF", async () => {
    const output = JSON.stringify(extractPayslip(await pagesOf("two-column.pdf"), "pdf"));
    for (const secret of ["ABCDE1234F", "100000000000", "000000000000", "Asha"]) expect(output).not.toContain(secret);
    expect(output).toContain("PAN");
  });

  it("fills nothing for a document that is not a payslip", async () => {
    const parsed = extractPayslip(await pagesOf("not-a-payslip.pdf"), "pdf");
    expect(parsed.values).toEqual({});
    expect(parsed.fields).toEqual({});
    expect(parsed.warnings).toEqual([NOT_A_PAYSLIP_MESSAGE]);
  });

  it("finds no text in the scanned fixture", async () => {
    expect((await pagesOf("scanned-image-only.pdf")).flat()).toEqual([]);
  });

  it("needs the right password for the protected fixture", async () => {
    await expect(pagesOf("password-protected.pdf")).rejects.toMatchObject({ name: "PasswordException" });
    await expect(pagesOf("password-protected.pdf", "wrong")).rejects.toMatchObject({ name: "PasswordException" });
  });

  it("rejects the malformed fixture", async () => {
    await expect(pagesOf("malformed.pdf")).rejects.toMatchObject({ name: "InvalidPDFException" });
  });
});

describe("column handling", () => {
  const head = [at("Earnings", 0, 0), at("Current Month", 200, 0), at("Year to Date", 320, 0)];

  it("takes the month column wherever it sits", () => {
    const swapped = [at("Earnings", 0, 0), at("YTD", 200, 0), at("Amount", 320, 0)];
    const rows = [at("Basic", 0, 20), at("6,00,000", 190, 20), at("50,000", 320, 20), at("HRA", 0, 40), at("2,40,000", 190, 40), at("20,000", 320, 40), at("Net Pay", 0, 60), at("70,000", 320, 60)];
    expect(extractPayslip([[...swapped, ...rows]], "pdf").values).toEqual({ basic: 50_000, hra: 20_000, netPay: 70_000 });
  });

  it("leaves a field empty when only the year-to-date column has a figure", () => {
    const parsed = extractPayslip(
      [[...head, at("Basic", 0, 20), at("50,000", 220, 20), at("HRA", 0, 40), at("20,000", 220, 40), at("Bonus", 0, 60), at("90,000", 325, 60), at("Net Pay", 0, 80), at("70,000", 220, 80)]],
      "pdf"
    );
    expect(parsed.values.bonus).toBeUndefined();
    expect(parsed.values.basic).toBe(50_000);
  });

  it("marks several amounts without headings as low confidence", () => {
    const parsed = extractPayslip(
      [[at("Basic", 0, 0), at("60,000", 200, 0), at("50,000", 300, 0), at("HRA", 0, 20), at("20,000", 200, 20), at("Special Allowance", 0, 40), at("5,000", 200, 40)]],
      "pdf"
    );
    expect(parsed.fields.basic?.level).toBe("low");
    expect(parsed.fields.hra?.level).toBe("high");
  });

  it("does not hand an unknown line’s amount to the label before it", () => {
    const parsed = extractPayslip(
      [[at("Special Allowance", 0, 0), at("Meal Wallet", 250, 0), at("900", 400, 0), at("Basic", 0, 20), at("50,000", 200, 20), at("HRA", 0, 40), at("20,000", 200, 40), at("Gross Pay", 0, 60), at("70,000", 200, 60)]],
      "pdf"
    );
    expect(parsed.values.specialAllowance).toBeUndefined();
    expect(parsed.unmatched.join(" ")).toContain("Meal Wallet");
  });

  it("forces confirmation of totals that do not add up", () => {
    const parsed = extractPayslip(
      [[at("Basic", 0, 0), at("50,000", 200, 0), at("HRA", 0, 20), at("20,000", 200, 20), at("Gross Pay", 0, 40), at("80,000", 200, 40)]],
      "pdf"
    );
    expect(parsed.fields.grossPay?.level).toBe("low");
    expect(parsed.fields.basic?.level).toBe("medium");
    expect(unconfirmedFields(parsed.fields, [])).toEqual(["grossPay"]);
    expect(unconfirmedFields(parsed.fields, ["grossPay"])).toEqual([]);
  });

  it("never gives a scanned figure high confidence, and low when the reader was unsure", () => {
    const sure = { confidence: 96 };
    const parsed = extractPayslip(
      [[at("Basic", 0, 0, sure), at("50,000", 200, 0, sure), at("HRA", 0, 20, sure), at("20,000", 200, 20, { confidence: 62 }), at("Special Allowance", 0, 40, sure), at("5.000", 200, 40, sure)]],
      "ocr"
    );
    expect(parsed.fields.basic?.level).toBe("medium");
    expect(parsed.fields.hra?.level).toBe("low");
    expect(parsed.values.specialAllowance).toBe(5_000);
    expect(parsed.fields.specialAllowance?.level).toBe("low");
  });

  it("joins split digits and reads signs, percentages and dates correctly", () => {
    const [row] = buildRows([at("Basic 01/12/2026 @ 40% (-1,500)", 0, 0)]);
    expect(row.cells.filter((c) => "value" in c)).toEqual([expect.objectContaining({ value: 1500, negative: true })]);
    const [split] = buildRows([at("1,25", 0, 0, { width: 20 }), at(",000", 20.2, 0, { width: 20 })]);
    expect(split.cells).toEqual([expect.objectContaining({ value: 125_000 })]);
  });
});

describe("confidence for pasted text", () => {
  it("marks ambiguous lines low and clean lines high", () => {
    const parsed = parsePayslipText("Basic 50,000 50,000 6,00,000\nHRA 20,000\nTDS 100\nTDS 200");
    expect(parsed.fields.basic?.level).toBe("low");
    expect(parsed.fields.hra?.level).toBe("high");
    expect(parsed.fields.incomeTax?.level).toBe("low");
  });
});

describe("file classification", () => {
  const head = (text: string) => new TextEncoder().encode(text);

  it("trusts the content over the name", () => {
    expect(classifyPayslipFile("slip.txt", 100, head("%PDF-1.7"))).toEqual({ ok: true, kind: "pdf" });
    expect(classifyPayslipFile("slip", 100, head("\n%PDF-1.4"))).toEqual({ ok: true, kind: "pdf" });
    expect(classifyPayslipFile("slip.pdf", 100, head("Basic,100"))).toMatchObject({ ok: false });
    expect(classifyPayslipFile("slip.csv", 100, head("Basic,100"))).toEqual({ ok: true, kind: "text" });
    expect(classifyPayslipFile("slip.pdf", 100, new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toMatchObject({ ok: false });
    expect(classifyPayslipFile("slip.pdf", 0, head(""))).toMatchObject({ ok: false });
  });

  it("applies the 5 MB PDF limit at the boundary", () => {
    expect(classifyPayslipFile("a.pdf", MAX_PDF_BYTES, head("%PDF-1.7")).ok).toBe(true);
    expect(classifyPayslipFile("a.pdf", MAX_PDF_BYTES + 1, head("%PDF-1.7")).ok).toBe(false);
  });
});
