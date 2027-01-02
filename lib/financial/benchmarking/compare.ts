/**
 * Comparisons against published aggregates. Averages never become percentiles.
 */

import { isStaleRecord, todayIsoDate, type AggregateRecord } from "./aggregates";
import {
  incompatibleMeasureMessage,
  measuresCompatible,
  type EarningsMeasure,
} from "./measures";

export type ComparisonInput = {
  userValue: number;
  userMeasure: EarningsMeasure;
  reference: AggregateRecord | undefined;
  asOf?: string;
};

export type MeanComparison = {
  status: "ok";
  userValue: number;
  referenceValue: number;
  absoluteDifference: number;
  percentageDifference: number;
  earningsMultiple: number;
  reference: AggregateRecord;
  interpretation: string;
  limitations: readonly string[];
};

export type ComparisonResult =
  | MeanComparison
  | { status: "missing-dataset" }
  | { status: "incompatible-measure"; message: string }
  | { status: "zero-reference" }
  | { status: "invalid-user-value" }
  | { status: "stale-data"; reference: AggregateRecord }
  | { status: "unsupported-percentile"; message: string }
  | { status: "unsupported-age-cohort"; message: string };

export function compareWithPublishedMean(input: ComparisonInput): ComparisonResult {
  if (!input.reference) return { status: "missing-dataset" };
  if (!Number.isFinite(input.userValue) || input.userValue < 0) return { status: "invalid-user-value" };
  if (isStaleRecord(input.reference, input.asOf ?? todayIsoDate())) {
    return { status: "stale-data", reference: input.reference };
  }
  const referenceMeasure = input.reference.earningsDefinition as EarningsMeasure;
  if (!measuresCompatible(input.userMeasure, referenceMeasure)) {
    return { status: "incompatible-measure", message: incompatibleMeasureMessage(input.userMeasure, referenceMeasure) };
  }
  if (input.reference.statisticType !== "mean") {
    return {
      status: "unsupported-percentile",
      message: "This published record is not a mean that can be used for a difference comparison.",
    };
  }
  if (!(input.reference.value > 0)) return { status: "zero-reference" };

  const absoluteDifference = input.userValue - input.reference.value;
  const percentageDifference = (absoluteDifference / input.reference.value) * 100;
  const earningsMultiple = input.userValue / input.reference.value;
  const direction = absoluteDifference >= 0 ? "above" : "below";
  return {
    status: "ok",
    userValue: input.userValue,
    referenceValue: input.reference.value,
    absoluteDifference,
    percentageDifference,
    earningsMultiple,
    reference: input.reference,
    interpretation: `Your entered figure is ${Math.abs(percentageDifference).toFixed(1)}% ${direction} the published average. This is not a percentile and not a statement that you are underpaid or overpaid.`,
    limitations: input.reference.limitations,
  };
}

export type HistoricalChangeResult =
  | { status: "missing-dataset" }
  | { status: "incompatible-measure"; message: string }
  | { status: "zero-reference" }
  | {
      status: "ok";
      absoluteDifference: number;
      percentageDifference: number;
      earlier: AggregateRecord;
      later: AggregateRecord;
      caveat: string;
    };

export function historicalChange(earlier: AggregateRecord | undefined, later: AggregateRecord | undefined): HistoricalChangeResult {
  if (!earlier || !later) return { status: "missing-dataset" };
  if (earlier.earningsDefinition !== later.earningsDefinition) {
    return {
      status: "incompatible-measure",
      message: incompatibleMeasureMessage(earlier.earningsDefinition as EarningsMeasure, later.earningsDefinition as EarningsMeasure),
    };
  }
  if (!(earlier.value > 0)) return { status: "zero-reference" };
  return {
    status: "ok",
    absoluteDifference: later.value - earlier.value,
    percentageDifference: ((later.value - earlier.value) / earlier.value) * 100,
    earlier,
    later,
    caveat:
      "PLFS 2025 used a revised sampling design. A change from 2024 to 2025 may not be strictly comparable with earlier year-to-year changes.",
  };
}

export function refusePercentileFromAverage(): { status: "unsupported-percentile"; message: string } {
  return {
    status: "unsupported-percentile",
    message: "A percentile cannot be estimated from an average or from an assumed salary distribution.",
  };
}

export function taxBandPlacement(annualSalaryIncome: number, bands: readonly AggregateRecord[]): {
  status: "ok";
  band: AggregateRecord;
  note: string;
} | { status: "invalid-user-value" } | { status: "missing-dataset" } {
  if (!Number.isFinite(annualSalaryIncome) || annualSalaryIncome < 0) return { status: "invalid-user-value" };
  if (bands.length === 0) return { status: "missing-dataset" };
  const band =
    annualSalaryIncome === 0
      ? bands.find((item) => item.bandHighInclusive === 0)
      : bands.find(
          (item) =>
            item.bandLowExclusive !== undefined &&
            item.bandHighInclusive !== undefined &&
            annualSalaryIncome > item.bandLowExclusive &&
            annualSalaryIncome <= item.bandHighInclusive
        );
  if (!band) return { status: "missing-dataset" };
  return {
    status: "ok",
    band,
    note: "This places the entered amount in a published tax-return salary-income band for individual filers in AY 2023-24. It is not a percentile of India and not a PLFS earnings comparison.",
  };
}
