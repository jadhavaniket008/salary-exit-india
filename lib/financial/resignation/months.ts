/**
 * Calendar-month helpers. A month key is "YYYY-MM". Nothing here reads the clock:
 * callers pass the date or the start month in.
 */

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export type YearMonth = { year: number; month: number };

export function parseMonthKey(key: string): YearMonth | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(key);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null;
}

export function monthKeyFromDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function addMonths(key: string, count: number): string | null {
  const parsed = parseMonthKey(key);
  if (!parsed) return null;
  const index = parsed.year * 12 + (parsed.month - 1) + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/**
 * Label for the n-th simulated month (1 = the start month). Falls back to
 * "Month n" when the start month is not known, for example before hydration.
 */
export function monthLabel(startMonth: string | null, offset: number): string {
  const key = startMonth ? addMonths(startMonth, offset - 1) : null;
  const parsed = key ? parseMonthKey(key) : null;
  return parsed ? `${MONTH_NAMES[parsed.month - 1]} ${parsed.year}` : `Month ${offset}`;
}
