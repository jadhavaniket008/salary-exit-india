/**
 * Percentile-provider contract. Published government averages live in
 * published.ts and are not registered here, because an average cannot support
 * a percentile. This registry stays empty until a licensed distribution exists.
 */

export type BenchmarkQuery = {
  role: string;
  geography: string;
  experienceBand: string;
};

export type DatasetMetadata = {
  id: string;
  name: string;
  /** Who is in the data. */
  population: string;
  /** Date the data describes (YYYY-MM-DD). */
  asOfDate: string;
  geography: string;
  /** What "salary" means, e.g. annual fixed pay or total CTC. */
  salaryDefinition: string;
  currency: string;
  sampleSize: number;
  methodology: string;
  limitations: readonly string[];
  /** Licence or permission that allows this use. */
  dataUseRights: string;
};

export type DataProvider = {
  metadata: DatasetMetadata;
  /** Annual salaries for one cohort, or an empty list when it has none. */
  getCohort: (query: BenchmarkQuery) => readonly number[];
};

/** Deliberately empty. */
export const BENCHMARK_PROVIDERS: readonly DataProvider[] = [];

/** Problems that make a dataset unusable; empty when the metadata is complete. */
export function validateDatasetMetadata(metadata: DatasetMetadata): string[] {
  const errors: string[] = [];
  const text = [
    "id",
    "name",
    "population",
    "geography",
    "salaryDefinition",
    "currency",
    "methodology",
    "dataUseRights",
  ] as const;
  for (const key of text) {
    if (!metadata[key]?.trim()) errors.push(`${key} is required.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(metadata.asOfDate)) errors.push("asOfDate must be YYYY-MM-DD.");
  if (!Number.isInteger(metadata.sampleSize) || metadata.sampleSize <= 0) {
    errors.push("sampleSize must be a positive whole number.");
  }
  if (metadata.limitations.length === 0 || metadata.limitations.some((l) => !l.trim())) {
    errors.push("limitations must be stated.");
  }
  return errors;
}
