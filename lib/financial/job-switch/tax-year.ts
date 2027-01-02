/**
 * Tax Year 2026–27 calendar (1 April 2026 to 31 March 2027). Dates are ISO
 * "YYYY-MM-DD" strings so they compare correctly as text and never shift with
 * the visitor's time zone.
 */

export const TAX_YEAR_LABEL = "Tax Year 2026–27";
export const TAX_YEAR_START = "2026-04-01";
export const TAX_YEAR_END = "2027-03-31";

/** Payroll months in tax-year order: index 0 is April 2026, index 11 is March 2027. */
export const TAX_YEAR_MONTHS = [
  "April 2026",
  "May 2026",
  "June 2026",
  "July 2026",
  "August 2026",
  "September 2026",
  "October 2026",
  "November 2026",
  "December 2026",
  "January 2027",
  "February 2027",
  "March 2027",
] as const;

export function isRealDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function isInTaxYear(iso: string): boolean {
  return iso >= TAX_YEAR_START && iso <= TAX_YEAR_END;
}

/** Tax-year month index (April = 0) of a date inside the tax year. */
export function monthIndexOf(iso: string): number {
  const month = Number(iso.slice(5, 7));
  return (month + 8) % 12;
}
