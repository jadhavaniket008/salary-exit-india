/**
 * Weighted combination of published subgroup means. Unweighted averages of means
 * are refused, because subgroup sizes differ.
 */

export type WeightedPart = { mean: number; weight: number };

export function weightedMean(parts: readonly WeightedPart[]): { ok: true; value: number } | { ok: false; error: string } {
  if (parts.length === 0) return { ok: false, error: "No subgroup figures were supplied." };
  if (parts.some((part) => !Number.isFinite(part.mean) || !Number.isFinite(part.weight) || part.weight <= 0)) {
    return { ok: false, error: "Each subgroup needs a finite mean and a positive population weight." };
  }
  const weight = parts.reduce((sum, part) => sum + part.weight, 0);
  const value = parts.reduce((sum, part) => sum + part.mean * part.weight, 0) / weight;
  return { ok: true, value };
}

export function unweightedMeanOfMeans(): { ok: false; error: string } {
  return {
    ok: false,
    error: "An overall mean cannot be calculated by averaging subgroup means without population weights.",
  };
}
