/**
 * Publication thresholds and differencing protection for voluntary contributions.
 * Official government aggregates are independent of these community rules.
 */

export const COHORT_SUPPRESS_BELOW = 30;
export const COHORT_BROAD_BELOW = 100;
export const COHORT_MEDIAN_BELOW = 250;

export type CohortPublication =
  | { level: "suppressed"; reason: string }
  | { level: "broad"; reason: string }
  | { level: "median-bands"; reason: string }
  | { level: "detailed-eligible"; reason: string };

export function cohortPublicationLevel(validObservations: number): CohortPublication {
  if (!Number.isFinite(validObservations) || validObservations < COHORT_SUPPRESS_BELOW) {
    return { level: "suppressed", reason: "Under 30 valid observations: the cohort is suppressed." };
  }
  if (validObservations < COHORT_BROAD_BELOW) {
    return {
      level: "broad",
      reason: "30–99 valid observations: only broad descriptive distributions, with limitations.",
    };
  }
  if (validObservations < COHORT_MEDIAN_BELOW) {
    return {
      level: "median-bands",
      reason: "100–249 valid observations: median bands and interquartile ranges where the bands support them.",
    };
  }
  return {
    level: "detailed-eligible",
    reason: "250 or more valid observations: more detailed breakdowns may be evaluated, still with suppression of small cells.",
  };
}

export type AggregateSlice = {
  filters: Record<string, string>;
  count: number;
};

/**
 * If two published slices differ by one filter and the count gap is below the
 * suppression threshold, the smaller overlapping slice is withheld so the gap
 * cannot identify a contributor.
 */
export function protectAgainstDifferencing(slices: readonly AggregateSlice[]): {
  published: AggregateSlice[];
  withheld: AggregateSlice[];
} {
  const published: AggregateSlice[] = [];
  const withheld: AggregateSlice[] = [];
  for (const slice of slices) {
    if (slice.count < COHORT_SUPPRESS_BELOW) {
      withheld.push(slice);
      continue;
    }
    const risky = slices.some((other) => {
      if (other === slice) return false;
      const keys = new Set([...Object.keys(slice.filters), ...Object.keys(other.filters)]);
      let differences = 0;
      for (const key of keys) {
        if ((slice.filters[key] ?? "") !== (other.filters[key] ?? "")) differences += 1;
      }
      const gap = Math.abs(slice.count - other.count);
      return differences === 1 && gap > 0 && gap < COHORT_SUPPRESS_BELOW;
    });
    if (risky) withheld.push(slice);
    else published.push(slice);
  }
  return { published, withheld };
}

export function salaryBandUncertainty(band: string): string {
  return `Your figure falls in the ${band} band. Banded data cannot support an exact percentile, so SalaryExit shows the band and its uncertainty rather than a rank.`;
}
