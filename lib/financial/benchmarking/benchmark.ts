/**
 * Percentiles for a registered dataset only. The maths is not exported, so a
 * percentile cannot be produced from an unregistered list of numbers.
 */

import {
  BENCHMARK_PROVIDERS,
  validateDatasetMetadata,
  type BenchmarkQuery,
  type DataProvider,
  type DatasetMetadata,
} from "./provider";

/** Cohorts smaller than this are suppressed. */
export const MIN_COHORT_SIZE = 30;

export type BenchmarkResult =
  | { status: "unavailable" }
  | { status: "invalid-dataset"; errors: string[] }
  | { status: "suppressed" }
  | {
      status: "ok";
      cohortSize: number;
      p25: number;
      median: number;
      p75: number;
      metadata: DatasetMetadata;
    };

/** Linear interpolation between closest ranks; `sorted` must be ascending. */
function percentile(sorted: readonly number[], p: number): number {
  const position = ((sorted.length - 1) * p) / 100;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

export function benchmarkSalary(
  providerId: string,
  query: BenchmarkQuery,
  registry: readonly DataProvider[] = BENCHMARK_PROVIDERS
): BenchmarkResult {
  const provider = registry.find((p) => p.metadata.id === providerId);
  if (!provider) return { status: "unavailable" };
  const errors = validateDatasetMetadata(provider.metadata);
  if (errors.length > 0) return { status: "invalid-dataset", errors };

  const sorted = provider
    .getCohort(query)
    .filter((v) => Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b);
  if (sorted.length < MIN_COHORT_SIZE) return { status: "suppressed" };

  return {
    status: "ok",
    cohortSize: sorted.length,
    p25: percentile(sorted, 25),
    median: percentile(sorted, 50),
    p75: percentile(sorted, 75),
    metadata: provider.metadata,
  };
}
