/**
 * Money and percentage helpers shared by v2 engines.
 *
 * Rounding convention: engines keep full floating-point precision and never
 * round intermediate values; rounding to whole rupees happens only at display.
 * Payroll systems may round per component, so payslips can differ by a few rupees.
 */

import { sanitizeNumber } from "@/lib/validation/sanitize";
import { formatInr } from "@/lib/format-inr";

/** Upper bound accepted from forms: ₹1,000 crore. Guards against typos and overflow. */
export const MAX_AMOUNT = 10_000_000_000;

export type ParsedNumber = { ok: true; value: number } | { ok: false; error: string };

export type ParseOptions = {
  label: string;
  /** When set, a blank field resolves to this value instead of an error. */
  fallback?: number;
  min?: number;
  max?: number;
};

export function parseAmount(raw: string, options: ParseOptions): ParsedNumber {
  const { label, fallback, min = 0, max = MAX_AMOUNT } = options;
  const parsed = sanitizeNumber(raw.replace(/₹/g, ""), { label, fallback });
  if (!parsed.ok) return parsed;
  if (parsed.value < min) {
    return { ok: false, error: min === 0 ? `${label} cannot be negative.` : `${label} must be at least ${min}.` };
  }
  if (parsed.value > max) {
    return { ok: false, error: `${label} is larger than this tool supports.` };
  }
  return parsed;
}

/** Percentage change as a percent value (20 means +20%). Null when the base is not positive. */
export function percentChange(from: number, to: number): number | null {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from <= 0) return null;
  return ((to - from) / from) * 100;
}

export function formatPercent(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return "n/a";
  const rounded = Number(value.toFixed(digits));
  return `${rounded.toLocaleString("en-IN", { maximumFractionDigits: digits })}%`;
}

export function formatSignedInr(value: number): string {
  if (!Number.isFinite(value) || Math.round(value) === 0) return formatInr(0);
  return `${value > 0 ? "+" : "−"}${formatInr(Math.abs(value))}`;
}
