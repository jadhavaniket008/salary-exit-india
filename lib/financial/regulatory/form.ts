/** Parse string form values into numbers while collecting field-level errors. */

import { parseAmount, type ParseOptions } from "@/lib/financial/money";

export type FormValues = Record<string, string>;

export function formReader(values: FormValues) {
  const errors: Record<string, string> = {};
  const num = (key: string, options: ParseOptions): number => {
    const parsed = parseAmount(values[key] ?? "", options);
    if (parsed.ok) return parsed.value;
    errors[key] = parsed.error;
    return options.fallback ?? 0;
  };
  return { num, errors };
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date written as YYYY-MM-DD between 1990 and 2100. */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 1990 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
