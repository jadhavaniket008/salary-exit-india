/**
 * Turns pasted or uploaded payslip text into draft field values for the user to
 * check. Identifiers are masked before anything else happens, and the result
 * carries only labels, amounts and a few masked unrecognised lines — never the
 * original text.
 */

import { MAX_AMOUNT } from "@/lib/financial/money";
import { lowerConfidence, type FieldConfidences } from "./confidence";
import { findLabels, type LabelMatch } from "./labels";
import { maskSensitive, type MaskCounts } from "./mask";
import {
  getPayslipField,
  type ExtractionSource,
  type PayslipFieldId,
  type PayslipValues,
} from "./types";

export type ParsedMatch = { field: PayslipFieldId; label: string; amount: number };

export type ParsedPayslip = {
  values: PayslipValues;
  matches: ParsedMatch[];
  /** Masked lines with numbers that were not understood. */
  unmatched: string[];
  warnings: string[];
  masked: MaskCounts;
  /** Confidence for every filled field. */
  fields: FieldConfidences;
  source: ExtractionSource;
};

/** Fields where several payslip lines legitimately add up. */
export const ADDITIVE = new Set<PayslipFieldId>([
  "otherAllowances",
  "reimbursements",
  "bonus",
  "arrears",
  "otherDeductions",
]);

export const IDENTITY_LINE = /\b(name|employee\s*(id|code|no|number)|emp\.?\s*(id|code|no)|address|designation|date of)\b/i;
export const NOT_AN_AMOUNT_AFTER_LABEL = /^[\s.:#\-/]*(no\b|number\b|num\b|id\b|a\/c|account\b|days?\b|uan\b)/i;
const AMOUNT = /\d{1,3}(?:,\d{2,3})*,\d{3}(?!\d)(?:\.\d+)?|\d+(?:\.\d+)?/g;
export const MAX_UNMATCHED = 15;
/**
 * "Apr 2026" or "Apr-26". Whole month names only, so "Deductions 2000" or
 * "Marketing 2030" keep their amounts.
 */
export const MONTH_STAMP =
  /(?<![a-z])(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?![a-z])(?:[\s\-/'’]*20[2-3]\d|\s*[\-/'’]\s*\d{2})(?![\d,.])/gi;

function cleanLine(line: string): string {
  return (
    line
      // Quoted CSV cells must not merge into one number.
      .replace(/"\s*[,;|]\s*"/g, "   ")
      .replace(/"/g, " ")
      .replace(/[\t|;]/g, "   ")
      // Percentages, section numbers, dates and month-year stamps are not amounts.
      .replace(/\d+(?:\.\d+)?\s*%/g, " ")
      .replace(/\b80\s*(?:c|ccd|d)\b/gi, " ")
      .replace(/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g, " ")
      .replace(MONTH_STAMP, " ")
      .replace(/₹|(?<![a-z])(?:rs\.?|inr)(?![a-z])|\/-/gi, " ")
  );
}

/** "Income Tax (TDS)": the bracketed label repeats the outer one and must not steal the amount. */
export function dropBracketAliases(line: string, labels: LabelMatch[]): LabelMatch[] {
  const kept: LabelMatch[] = [];
  for (const label of labels) {
    const previous = kept[kept.length - 1];
    const bracketed =
      previous !== undefined &&
      /^\s*\(\s*$/.test(line.slice(previous.end, label.start)) &&
      /^\s*\)/.test(line.slice(label.end));
    if (!bracketed) kept.push(label);
    else if (label.target === "arrears") kept[kept.length - 1] = { ...previous, target: "arrears" };
  }
  return kept;
}

export type JoinedLabel = LabelMatch & {
  /** Set when the label names two different items ("Basic & DA"), so the split is unknown. */
  combined?: boolean;
};

/** "Basic & DA" is one line with one amount. It is filled under the first name and must be confirmed. */
export function joinCombinedLabels(line: string, labels: LabelMatch[]): JoinedLabel[] {
  const joined: JoinedLabel[] = [];
  for (const label of labels) {
    const previous = joined[joined.length - 1];
    if (
      previous &&
      previous.target !== "ignore" &&
      label.target !== "ignore" &&
      /^\s*(?:&|\+|\/|and)\s*$/i.test(line.slice(previous.end, label.start))
    ) {
      joined[joined.length - 1] = {
        ...previous,
        end: label.end,
        combined: previous.combined || previous.target !== label.target,
      };
    } else joined.push(label);
  }
  return joined;
}

export const COMBINED_LABEL_REASON = "The label names two items with one amount.";

type Amount = { value: number; negative: boolean; grouped: boolean };

function amountsIn(segment: string): Amount[] {
  const amounts: Amount[] = [];
  for (const match of segment.matchAll(AMOUNT)) {
    const before = segment.slice(0, match.index);
    const after = segment.slice(match.index + match[0].length);
    // Skip digits glued to letters (codes such as "A12").
    if (/[a-z]$/i.test(before)) continue;
    const signed = /(^|[\s:,])-$/.test(before);
    const bracketed = /\(\s*-?$/.test(before) && /^\s*\)/.test(after);
    amounts.push({
      value: Number(match[0].replace(/,/g, "")),
      negative: signed || bracketed,
      grouped: match[0].includes(","),
    });
  }
  return amounts;
}

export function parsePayslipText(text: string): ParsedPayslip {
  const masked = maskSensitive(text);
  const values: PayslipValues = {};
  const matches: ParsedMatch[] = [];
  const unmatched: string[] = [];
  const warnings: string[] = [];
  const multiple = new Set<string>();
  const commaSeparated = new Set<string>();
  const fields: FieldConfidences = {};

  for (const original of masked.text.split("\n")) {
    const line = cleanLine(original);
    const labels = joinCombinedLabels(line, dropBracketAliases(line, findLabels(line)));
    let understood = false;

    for (let i = 0; i < labels.length; i++) {
      const label = labels[i];
      const segment = line.slice(label.end, labels[i + 1]?.start ?? line.length);
      if (label.target === "ignore") {
        understood = true;
        continue;
      }
      if (NOT_AN_AMOUNT_AFTER_LABEL.test(segment)) continue;
      const amounts = amountsIn(segment);
      if (amounts.length === 0) continue;

      const field = label.target;
      const name = getPayslipField(field).label;
      const amount = amounts[0];
      if (field === "lossOfPay" && !amount.grouped && amount.value <= 31) {
        warnings.push("A loss-of-pay figure looked like a number of days, so it was not used as an amount.");
        continue;
      }
      if (amount.negative) {
        warnings.push(
          `${name} is shown as a negative amount, so it was not filled in. If it was recovered from you, add it under other deductions.`
        );
        continue;
      }
      if (amount.value > MAX_AMOUNT) {
        warnings.push(`${name} is larger than this tool supports and was not filled in.`);
        continue;
      }
      understood = true;
      if (amounts.length > 1) multiple.add(name);
      if (amount.grouped && /^\s*,\s*\d/.test(segment)) commaSeparated.add(name);

      const existing = values[field];
      if (existing !== undefined && !ADDITIVE.has(field)) {
        if (existing !== amount.value) {
          warnings.push(`${name} appears more than once with different amounts. The first one was kept.`);
          lowerConfidence(fields, field, "low", "Found more than once with different amounts.");
        }
        continue;
      }
      values[field] = (existing ?? 0) + amount.value;
      matches.push({ field, label: line.slice(label.start, label.end).trim(), amount: amount.value });
      lowerConfidence(fields, field, existing === undefined ? "high" : "medium", existing === undefined ? undefined : "Sum of several lines.");
      if (amounts.length > 1) lowerConfidence(fields, field, "low", "Several amounts on the line; the first was used.");
      if (commaSeparated.has(name)) lowerConfidence(fields, field, "low", "Commas on this line are ambiguous.");
      if (label.combined) lowerConfidence(fields, field, "low", COMBINED_LABEL_REASON);
    }

    if (
      !understood &&
      /\d/.test(original) &&
      !IDENTITY_LINE.test(original) &&
      unmatched.length < MAX_UNMATCHED
    ) {
      unmatched.push(original.trim().slice(0, 120));
    }
  }

  if (multiple.size > 0) {
    warnings.push(
      `More than one amount was found for ${[...multiple].join(", ")}. The first was used — check it is this month’s column, not a rate or year-to-date figure.`
    );
  }
  if (commaSeparated.size > 0) {
    warnings.push(
      `Check ${[...commaSeparated].join(", ")}: on a comma-separated line, commas inside an amount can be ambiguous.`
    );
  }

  return { values, matches, unmatched, warnings: [...new Set(warnings)], masked: masked.counts, fields, source: "text" };
}
