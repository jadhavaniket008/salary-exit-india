/**
 * Masks personal identifiers before any payslip text is shown back to the user.
 * Pattern based: it cannot recognise names, addresses or employee codes, so the
 * parser additionally avoids echoing lines that carry those labels.
 */

import { hasPayLabel } from "./labels";

export type MaskKind =
  | "email"
  | "PAN"
  | "IFSC"
  | "PF member ID"
  | "bank account"
  | "UAN"
  | "phone number"
  | "Aadhaar or 12-digit ID";

export type MaskCounts = Partial<Record<MaskKind, number>>;

const IDENTITY_KEYWORD = /\b(aadhaar|aadhar|uidai|uid|uan|phone|mobile|contact|account|acct)\b|a\/c/i;

/** Placeholders deliberately contain no digits and no payslip field labels. */
const PLACEHOLDER: Record<MaskKind, string> = {
  email: "[email hidden]",
  PAN: "[PAN hidden]",
  IFSC: "[IFSC hidden]",
  "PF member ID": "[member ID hidden]",
  "bank account": "[account hidden]",
  UAN: "[UAN hidden]",
  "phone number": "[phone hidden]",
  "Aadhaar or 12-digit ID": "[ID hidden]",
};

function maskLine(input: string, counts: MaskCounts): string {
  let line = input;
  const hit = (kind: MaskKind) => {
    counts[kind] = (counts[kind] ?? 0) + 1;
    return PLACEHOLDER[kind];
  };
  const whole = (pattern: RegExp, kind: MaskKind) => {
    line = line.replace(pattern, () => hit(kind));
  };
  /** Keeps capture group 1 (the keyword) and masks the rest. */
  const afterKeyword = (pattern: RegExp, kind: MaskKind) => {
    line = line.replace(pattern, (_match, keyword: string) => `${keyword}${hit(kind)}`);
  };
  // Spaced digit groups can also be several amounts in columns, so they are only
  // masked when the line names an identifier or has no payslip label at all.
  const maskSpaced = IDENTITY_KEYWORD.test(line) || !hasPayLabel(line);

  whole(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, "email");
  whole(/(?<![a-z])[a-z]{5}\d{4}[a-z](?![a-z0-9])/gi, "PAN");
  whole(/(?<![a-z0-9])[a-z]{4}0[a-z0-9]{6}(?![a-z0-9])/gi, "IFSC");
  whole(/(?<![a-z])[a-z]{2}\/[a-z]{3}\/\d{5,7}(?:\/\d{1,7})*/gi, "PF member ID");
  whole(/(?<![a-z])[a-z]{5}\d{17}(?!\d)/gi, "PF member ID");
  afterKeyword(
    /((?:a\/c|account|acct)\.?\s*(?:no|number|num|#)\.?\s*[:\-#]?\s*)(?:[x*]+[\s-]?)*\d{2,}(?:[\s-]\d{3,})*/gi,
    "bank account"
  );
  afterKeyword(/((?:a\/c|account|acct)\.?\s*[:\-]?\s*)\d{3,}(?:[\s-]\d{3,}){1,5}/gi, "bank account");
  whole(/(?<![a-z])[x*]{2,}[\s-]?\d{2,6}(?!\d)/gi, "bank account");
  afterKeyword(/((?<![a-z])uan(?![a-z])\D{0,12}?)\d(?:[\s-]?\d){9,13}/gi, "UAN");
  whole(/\+\s?91[\s-]?\d{5}[\s-]?\d{5}(?!\d)/g, "phone number");
  afterKeyword(
    /((?<![a-z])(?:phone|mobile|contact|tel)(?:\s*(?:no|number))?\.?\s*[:\-]?\s*)\d(?:[\s-]?\d){5,11}/gi,
    "phone number"
  );
  whole(/(?<!\d)\d{12}(?!\d)/g, "Aadhaar or 12-digit ID");
  if (maskSpaced) {
    whole(/(?<!\d)(?<!\d[.,])[2-9]\d{3}([ -])\d{4}\1\d{4}(?!\d|[.,]\d)/g, "Aadhaar or 12-digit ID");
  }
  whole(/(?<!\d)0?[6-9]\d{9}(?!\d)/g, "phone number");
  if (maskSpaced) {
    whole(/(?<!\d)(?<!\d[.,])[6-9]\d{4}[ -]\d{5}(?!\d|[.,]\d)/g, "phone number");
  }
  // Indian or western digit grouping never has 9+ consecutive digits, so these are identifiers.
  whole(/(?<!\d)\d{9,}(?!\d)/g, "bank account");
  return line;
}

export function maskSensitive(text: string): { text: string; counts: MaskCounts } {
  const counts: MaskCounts = {};
  const masked = text
    .split(/\r\n|\r|\n/)
    .map((line) => maskLine(line, counts))
    .join("\n");
  return { text: masked, counts };
}
