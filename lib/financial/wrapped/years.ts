/**
 * Salary Wrapped years. A wrapped year is a calendar year (January–December),
 * which straddles two tax years (April–March).
 *
 * To add a year: append an entry here (after its route and tool id exist in
 * lib/routes.ts and lib/tools/registry.ts) and add the matching page under
 * app/(site)/salary-wrapped/<year>/.
 */

import { ROUTES } from "@/lib/routes";
import type { ToolId } from "@/lib/tools/registry";

export type WrappedYear = {
  year: number;
  path: string;
  toolId: ToolId;
  /** Tax period that January–March of this calendar year belongs to. */
  janToMarTaxPeriod: string;
  /** Tax period that April–December of this calendar year belongs to. */
  aprToDecTaxPeriod: string;
};

export const WRAPPED_YEARS: readonly WrappedYear[] = [
  {
    year: 2026,
    path: ROUTES.salaryWrapped2026,
    toolId: "salaryWrapped2026",
    janToMarTaxPeriod: "FY 2025-26",
    aprToDecTaxPeriod: "Tax Year 2026–27",
  },
];

export const CURRENT_WRAPPED_YEAR: WrappedYear = WRAPPED_YEARS[WRAPPED_YEARS.length - 1];

export function getWrappedYear(year: number): WrappedYear {
  const config = WRAPPED_YEARS.find((entry) => entry.year === year);
  if (!config) throw new Error(`Salary Wrapped does not support ${year}.`);
  return config;
}

export const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
