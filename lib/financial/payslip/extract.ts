/**
 * Reads payslip fields from positioned text. Columns are identified from their
 * headings so that year-to-date and rate figures are not taken as the month.
 * Pure: nothing is stored, sent or logged.
 */

import { MAX_AMOUNT } from "@/lib/financial/money";
import { analysePayslip } from "./analyse";
import { lowerConfidence, type FieldConfidences } from "./confidence";
import { findLabels } from "./labels";
import { buildRows, isLabelText, isNumberCell, type NumberCell, type Row, type TextCell, type TextItem } from "./layout";
import { maskSensitive } from "./mask";
import {
  ADDITIVE,
  COMBINED_LABEL_REASON,
  dropBracketAliases,
  IDENTITY_LINE,
  joinCombinedLabels,
  MAX_UNMATCHED,
  NOT_AN_AMOUNT_AFTER_LABEL,
  type ParsedMatch,
  type ParsedPayslip,
} from "./parse";
import { getPayslipField, PAYSLIP_FIELDS, type PayslipFieldId, type PayslipValues } from "./types";

export const NOT_A_PAYSLIP_MESSAGE =
  "No payslip could be read from this file: it may be another kind of document, or a layout this tool cannot follow. Nothing was filled in. You can type the values instead.";

/** OCR readings below this word confidence must be confirmed one by one. */
export const OCR_CONFIDENT = 85;

type ColumnKind = "month" | "ytd" | "rate";
type Column = { kind: ColumnKind; x0: number; x1: number };

const COLUMN_PHRASE =
  /(year[\s-]*to[\s-]*date(?:\s*amount)?|y\.?t\.?d\.?(?:\s*amount)?|cumulative|(?:till|to)[\s-]*date|annual(?:ised)?|yearly|(?:monthly\s+)?rate|fixed|full\s*month|standard|master|entitle(?:d|ment)|structure|gross|current(?:\s*month)?|this\s*month|monthly|amount|earned|actual|paid)/gi;
const COMPONENT_HEADING = /\b(earnings?|deductions?|components?|particulars|description|pay\s*head|salary\s*head)\b/i;
const OTHER_SECTION =
  /(tax\s*(computation|projection|calculation|worksheet|estimate)|computation\s*of\s*(income\s*)?tax|income[\s-]*tax\s*(statement|details|sheet)|annual\s*(tax|income|earnings|salary)|form\s*(no\.?\s*)?(16|24q|122|124)\b|leave\s*(balance|details|summary)|year[\s-]*to[\s-]*date\s*summary|investment\s*declaration|ctc\s*(break[\s-]*up|structure|details))/i;
/** Totals are often printed outside the table, so they need not sit under a column. */
const SUMMARY_FIELDS = new Set<PayslipFieldId>(["grossPay", "netPay", "bankCredit"]);
const CORE_EVIDENCE: PayslipFieldId[] = ["basic", "hra", "specialAllowance", "grossPay", "netPay"];

const middle = (cell: { x0: number; x1: number }) => (cell.x0 + cell.x1) / 2;

function columnsIn(row: Row): Column[] | null {
  if (row.cells.some(isNumberCell)) return null;
  const phrases = row.cells.flatMap((cell) => {
    const width = (cell.x1 - cell.x0) / Math.max(cell.text.length, 1);
    return [...cell.text.matchAll(COLUMN_PHRASE)].map((match) => ({
      word: match[0].toLowerCase(),
      x0: cell.x0 + match.index * width,
      x1: cell.x0 + (match.index + match[0].length) * width,
    }));
  });
  const hasEarned = phrases.some((p) => /earned|actual|paid/.test(p.word));
  const columns = phrases.flatMap(({ word, x0, x1 }): Column[] => {
    if (word === "gross") return hasEarned ? [{ kind: "rate", x0, x1 }] : [];
    const kind: ColumnKind = /year|y\.?t\.?d|cumulative|date|annual/.test(word)
      ? "ytd"
      : /rate|fixed|full|standard|master|entitle|structure/.test(word)
        ? "rate"
        : "month";
    return [{ kind, x0, x1 }];
  });
  if (columns.length === 0) return null;
  const comparative = columns.length >= 2 && columns.some((c) => c.kind !== "month");
  return comparative || row.cells.some((c) => COMPONENT_HEADING.test(c.text)) ? columns : null;
}

/** A second heading line refines the first; "YTD" above "Amount" stays year-to-date. */
function stackColumns(above: Column[], below: Column[]): Column[] {
  const near = (a: Column, b: Column) => Math.abs(middle(a) - middle(b)) < 30;
  const refined = below.map((column) => {
    const parent = above.find((a) => a.kind !== "month" && near(a, column));
    return parent && column.kind === "month" ? { ...column, kind: parent.kind } : column;
  });
  return [...above.filter((a) => !below.some((b) => near(a, b))), ...refined];
}

function columnFor(number: NumberCell, columns: Column[]): Column | null {
  let best: Column | null = null;
  let bestDistance = Math.max(number.height, 8) * 4.5;
  for (const column of columns) {
    const distance = Math.min(
      Math.abs(number.x1 - column.x1),
      Math.abs(middle(number) - middle(column)),
      Math.abs(number.x0 - column.x0)
    );
    if (distance <= bestDistance) {
      best = column;
      bestDistance = distance;
    }
  }
  return best;
}

type Entry = { label: TextCell; numbers: NumberCell[] };

/** Each amount belongs to the nearest label on its left, whether or not the label is known. */
function entriesIn(row: Row): Entry[] {
  const entries: Entry[] = [];
  for (const cell of row.cells) {
    if (isNumberCell(cell)) entries[entries.length - 1]?.numbers.push(cell);
    else if (isLabelText(cell.text)) entries.push({ label: cell, numbers: [] });
  }
  return entries;
}

type Choice =
  | { number: NumberCell; doubt?: { level: "medium" | "low"; reason: string } }
  | { number: null; reason: string };

function chooseAmount(field: PayslipFieldId, numbers: NumberCell[], columns: Column[]): Choice {
  if (columns.length === 0) {
    return {
      number: numbers[0],
      doubt:
        numbers.length > 1
          ? { level: "low", reason: "Several amounts on the line and no column headings." }
          : undefined,
    };
  }
  const placed = numbers.map((number) => ({ number, column: columnFor(number, columns) }));
  const month = placed.filter((p) => p.column?.kind === "month");
  if (month.length > 0) {
    return {
      number: month[0].number,
      doubt: month.length > 1 ? { level: "low", reason: "Two amounts fall under this month’s column." } : undefined,
    };
  }
  const unplaced = placed.find((p) => p.column === null)?.number;
  if (SUMMARY_FIELDS.has(field) && numbers.length === 1) {
    return {
      number: numbers[0],
      doubt: unplaced
        ? { level: "medium", reason: "Printed outside the table columns." }
        : { level: "low", reason: "Sits under a rate or year-to-date column." },
    };
  }
  if (unplaced) {
    return {
      number: unplaced,
      doubt: columns.some((c) => c.kind === "month")
        ? { level: "low", reason: "Not clearly under the current-month column." }
        : { level: "medium", reason: "The current-month column has no heading." },
    };
  }
  return { number: null, reason: "has only a rate or year-to-date figure, so it was not filled in." };
}

export function extractPayslip(pages: TextItem[][], source: "pdf" | "ocr"): ParsedPayslip {
  const values: PayslipValues = {};
  const fields: FieldConfidences = {};
  const matches: ParsedMatch[] = [];
  const unmatched: string[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  const documentText: string[] = [];
  let columns: Column[] = [];
  let otherSection = false;

  for (const page of pages) {
    let previousWasHeading = false;
    for (const row of buildRows(page)) {
      documentText.push(row.text);

      const heading = columnsIn(row);
      if (heading) {
        columns = previousWasHeading ? stackColumns(columns, heading) : heading;
        previousWasHeading = true;
        if (row.cells.some((c) => /earning/i.test(c.text))) otherSection = false;
        continue;
      }
      previousWasHeading = false;
      const rowHasNumbers = row.cells.some(isNumberCell);
      if (!rowHasNumbers) {
        if (OTHER_SECTION.test(row.text)) otherSection = true;
        continue;
      }
      if (otherSection) continue;

      let understood = false;
      const entries = entriesIn(row);
      entries.forEach((entry, index) => {
        const text = entry.label.text;
        const labels = joinCombinedLabels(text, dropBracketAliases(text, findLabels(text)));
        const label = labels[0];
        if (!label) return;
        if (label.target === "ignore") {
          understood = true;
          return;
        }
        if (entry.numbers.length === 0 || NOT_AN_AMOUNT_AFTER_LABEL.test(text.slice(label.end))) return;

        const field = label.target;
        const name = getPayslipField(field).label;
        const nextX = entries[index + 1]?.label.x0 ?? Infinity;
        const relevant = columns.filter((c) => middle(c) > entry.label.x0 && middle(c) < nextX + 10);
        const choice = chooseAmount(field, entry.numbers, relevant);
        if (choice.number === null) {
          understood = true;
          warnings.push(`${name} ${choice.reason}`);
          return;
        }
        const { number } = choice;
        if (field === "lossOfPay" && !number.grouped && number.value <= 31) {
          warnings.push("A loss-of-pay figure looked like a number of days, so it was not used as an amount.");
          return;
        }
        if (number.negative) {
          warnings.push(
            `${name} is shown as a negative amount, so it was not filled in. If it was recovered from you, add it under other deductions.`
          );
          return;
        }
        if (number.value > MAX_AMOUNT) {
          warnings.push(`${name} is larger than this tool supports and was not filled in.`);
          return;
        }
        understood = true;

        const existing = values[field];
        const key = `${field}|${text.toLowerCase()}|${number.value}`;
        if (existing !== undefined && (!ADDITIVE.has(field) || seen.has(key))) {
          if (!ADDITIVE.has(field) && existing !== number.value) {
            warnings.push(`${name} appears more than once with different amounts. The first one was kept.`);
            lowerConfidence(fields, field, "low", "Found more than once with different amounts.");
          }
          return;
        }
        seen.add(key);
        values[field] = (existing ?? 0) + number.value;
        matches.push({ field, label: text.slice(label.start, label.end).trim(), amount: number.value });

        lowerConfidence(fields, field, "high");
        if (existing !== undefined) lowerConfidence(fields, field, "medium", "Sum of several lines.");
        if (choice.doubt) lowerConfidence(fields, field, choice.doubt.level, choice.doubt.reason);
        if (label.combined) lowerConfidence(fields, field, "low", COMBINED_LABEL_REASON);
        if (source === "ocr") {
          const ocr = Math.min(number.confidence ?? 0, entry.label.confidence ?? 0);
          if (ocr < OCR_CONFIDENT || number.repaired) lowerConfidence(fields, field, "low", "The scan was unclear here.");
          else lowerConfidence(fields, field, "medium", "Read from a scan, where digits can be wrong.");
        }
      });

      if (!understood && !IDENTITY_LINE.test(row.text) && unmatched.length < MAX_UNMATCHED) {
        unmatched.push(maskSensitive(row.text).text.slice(0, 120));
      }
    }
  }

  const masked = maskSensitive(documentText.join("\n")).counts;
  const found = Object.keys(values) as PayslipFieldId[];
  const looksLikePayslip =
    found.some((f) => CORE_EVIDENCE.includes(f)) &&
    (found.length >= 3 || (found.length === 2 && /pay\s*slip|salary\s*slip|earnings/i.test(documentText.join(" "))));
  if (!looksLikePayslip) {
    return { values: {}, matches: [], unmatched: [], warnings: [NOT_A_PAYSLIP_MESSAGE], masked, fields: {}, source };
  }

  crossCheck(values, fields, warnings);
  return { values, matches, unmatched, warnings: [...new Set(warnings)], masked, fields, source };
}

/** Totals that do not add up mean something was misread or missed. */
function crossCheck(values: PayslipValues, fields: FieldConfidences, warnings: string[]): void {
  const analysis = analysePayslip(values, { period: "from-oct-2026", employerPfListedAsDeduction: false });
  const lower = (group: "earning" | "deduction", reason: string) => {
    for (const field of PAYSLIP_FIELDS) {
      if (field.group === group && values[field.id] !== undefined) lowerConfidence(fields, field.id, "medium", reason);
    }
  };
  if (analysis.gross.status === "mismatch") {
    warnings.push("The earning lines do not add up to the printed gross pay. A line may be missing or misread.");
    lowerConfidence(fields, "grossPay", "low", "Earnings do not add up to this total.");
    lower("earning", "Earnings do not add up to gross pay.");
  }
  if (analysis.net.status === "mismatch") {
    warnings.push("Gross pay less deductions does not equal the printed net pay. A line may be missing or misread.");
    lowerConfidence(fields, "netPay", "low", "Deductions do not explain this total.");
    lower("deduction", "Net pay does not reconcile.");
  }
}
