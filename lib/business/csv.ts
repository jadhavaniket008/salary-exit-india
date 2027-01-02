/**
 * Strict CSV import/export for the bulk offer calculator. Pure and in-memory:
 * nothing here reads files, stores data or sends it anywhere.
 *
 * Only the offer columns below are accepted, so names, age, gender and other
 * personal attributes cannot be imported.
 */

import {
  computeOffer,
  validateOfferFields,
  type OfferBreakdown,
  type OfferFields,
  type OfferInput,
} from "@/lib/business/offer";

export const CSV_MAX_ROWS = 200;
export const CSV_MAX_BYTES = 200 * 1024;

export const CSV_COLUMNS = [
  "role_title",
  "fixed_ctc",
  "variable_annual",
  "joining_bonus",
  "basic_share_percent",
  "regime",
] as const;

type CsvColumn = (typeof CSV_COLUMNS)[number];

const COLUMN_FIELD: Record<CsvColumn, keyof OfferFields> = {
  role_title: "roleTitle",
  fixed_ctc: "fixedCtc",
  variable_annual: "variablePay",
  joining_bonus: "joiningBonus",
  basic_share_percent: "basicSharePercent",
  regime: "regime",
};

/** Fictional, illustrative offers. */
export const SAMPLE_CSV = [
  CSV_COLUMNS.join(","),
  "Software Engineer (illustrative),1200000,100000,0,40,new",
  "Senior Designer (illustrative),1800000,180000,100000,40,new",
  "Engineering Manager (illustrative),3600000,600000,200000,45,new",
  '"Analyst, Finance (illustrative)",900000,0,25000,50,old',
].join("\n");

export type CsvRecords = { ok: true; records: string[][] } | { ok: false; error: string };

/** RFC 4180 style parser. Blank lines are kept as empty records so row numbers match a spreadsheet. */
export function parseCsv(text: string): CsvRecords {
  const source = text.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let inQuotes = false;
  let afterQuote = false;
  let i = 0;

  const endField = () => {
    record.push(field);
    field = "";
    afterQuote = false;
  };
  const endRecord = () => {
    endField();
    records.push(record.length === 1 && record[0].trim() === "" ? [] : record);
    record = [];
  };
  const fail = (reason: string): CsvRecords => ({ ok: false, error: `Row ${records.length + 1}: ${reason}` });

  while (i < source.length) {
    const char = source[i];
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        afterQuote = true;
      } else field += char;
    } else if (char === ",") endField();
    else if (char === "\n" || char === "\r") {
      endRecord();
      if (char === "\r" && source[i + 1] === "\n") i += 1;
    } else if (afterQuote) return fail("unexpected text after a closing quote.");
    else if (char === '"') {
      if (field !== "") return fail("a quote appears inside an unquoted value.");
      inQuotes = true;
    } else field += char;
    i += 1;
  }

  if (inQuotes) return fail("a quoted value is never closed.");
  if (field !== "" || record.length > 0 || afterQuote) endRecord();
  return { ok: true, records };
}

export type BulkRow =
  | { row: number; ok: true; input: OfferInput; result: OfferBreakdown }
  | { row: number; ok: false; errors: string[] };

export type BulkResult = { ok: true; rows: BulkRow[] } | { ok: false; error: string };

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function evaluateOfferCsv(text: string): BulkResult {
  const fail = (error: string): BulkResult => ({ ok: false, error });
  // Character count is a lower bound on byte count, so very large input is rejected without encoding it.
  if (text.length > CSV_MAX_BYTES || utf8ByteLength(text) > CSV_MAX_BYTES) {
    return fail(`The CSV is larger than ${CSV_MAX_BYTES / 1024} KB.`);
  }
  if (text.includes("\u0000") || text.includes("\uFFFD")) {
    return fail("This does not look like a UTF-8 text file. Save it as “CSV UTF-8” and try again.");
  }
  const parsed = parseCsv(text);
  if (!parsed.ok) return fail(parsed.error);

  const [header = [], ...body] = parsed.records;
  if (header.length === 0) return fail("The first row must be the column header.");
  const columns = header.map((c) => c.trim().toLowerCase());
  const unknown = columns.filter((c) => !(CSV_COLUMNS as readonly string[]).includes(c));
  if (unknown.length > 0) {
    return fail(
      `Unsupported column: ${unknown.map((c) => c.slice(0, 40) || "(blank)").join(", ")}. Use only ${CSV_COLUMNS.join(", ")}.`
    );
  }
  if (new Set(columns).size !== columns.length) return fail("A column appears more than once.");
  const missing = CSV_COLUMNS.filter((c) => !columns.includes(c));
  if (missing.length > 0) return fail(`Missing column: ${missing.join(", ")}.`);

  const dataRows = body
    .map((cells, index) => ({ cells, row: index + 2 }))
    .filter((r) => r.cells.some((c) => c.trim() !== ""));
  if (dataRows.length === 0) return fail("Add at least one row below the header.");
  if (dataRows.length > CSV_MAX_ROWS) {
    return fail(`The CSV has ${dataRows.length} rows. The limit is ${CSV_MAX_ROWS}.`);
  }

  const rows = dataRows.map(({ cells, row }): BulkRow => {
    if (cells.length !== columns.length) {
      return { row, ok: false, errors: [`Expected ${columns.length} values but found ${cells.length}. Put quotes around values that contain commas.`] };
    }
    const fields = {} as OfferFields;
    columns.forEach((column, index) => {
      fields[COLUMN_FIELD[column as CsvColumn]] = cells[index];
    });
    const validation = validateOfferFields(fields);
    if (!validation.ok) return { row, ok: false, errors: Object.values(validation.errors) };
    return { row, ok: true, input: validation.value, result: computeOffer(validation.value) };
  });

  return { ok: true, rows };
}

/** Leading characters that spreadsheet programs may treat as the start of a formula. */
const FORMULA_START = /^[=+\-@\t\r\n＝＋－＠]/;

/** Numbers are written bare; text is always quoted, with formula-like values disarmed. */
export function csvCell(value: string | number): string {
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(rows: (string | number)[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

/** Valid rows only, with inputs and results rounded to whole rupees. */
export function exportBulkCsv(rows: BulkRow[]): string {
  const header = [
    "row",
    ...CSV_COLUMNS,
    "fixed_gross_annual",
    "employee_pf_monthly",
    "professional_tax_monthly",
    "income_tax_monthly",
    "take_home_monthly",
    "variable_after_tax",
    "joining_bonus_after_tax",
    "first_year_cash_after_tax",
  ];
  const body = rows.flatMap((r) =>
    r.ok
      ? [[
          r.row,
          r.input.roleTitle,
          r.input.fixedCtc,
          r.input.variablePay,
          r.input.joiningBonus,
          r.input.basicSharePercent,
          r.input.regime,
          Math.round(r.result.fixedGross),
          Math.round(r.result.monthlyPf),
          Math.round(r.result.monthlyProfessionalTax),
          Math.round(r.result.monthlyTax),
          Math.round(r.result.monthlyTakeHome),
          Math.round(r.result.variableNet),
          Math.round(r.result.joiningBonusNet),
          Math.round(r.result.firstYearCash),
        ]]
      : []
  );
  return toCsv([header, ...body]);
}
