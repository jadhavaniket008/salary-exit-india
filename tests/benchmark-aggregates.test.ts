import { describe, expect, it } from "vitest";
import { isPublishableRecord, isStaleRecord, missingCommercialPermission, validateAggregateRecord } from "@/lib/financial/benchmarking/aggregates";
import { compareWithPublishedMean, refusePercentileFromAverage, taxBandPlacement } from "@/lib/financial/benchmarking/compare";
import { ageCohortStatus, findPlfsReference, publishedRecord, PUBLISHED_AGGREGATES, taxSalaryBands } from "@/lib/financial/benchmarking/published";
import { cohortPublicationLevel, protectAgainstDifferencing, salaryBandUncertainty } from "@/lib/financial/benchmarking/safeguards";
import { salaryBand } from "@/lib/financial/benchmarking/survey";
import { unweightedMeanOfMeans, weightedMean } from "@/lib/financial/benchmarking/weighting";
import { hikeDisposableCards, publishedBenchmarkCards, runwayCards } from "@/lib/sharing/calculator-cards";
import { cardSummaryText } from "@/lib/sharing/links";
import { realityMetrics } from "@/lib/financial/reality/metrics";

describe("published aggregates", () => {
  it("loads verified PLFS all-India and occupation figures", () => {
    const allIndia = publishedRecord("mospi-plfs-2025-t38-all-india-rural-urban-person");
    expect(allIndia?.value).toBe(22698.65);
    expect(allIndia?.sampleSize).toBe(123782);
    expect(publishedRecord("mospi-plfs-2025-t51-1-rural-urban-person")?.value).toBe(50408.21);
    expect(PUBLISHED_AGGREGATES.every(isPublishableRecord)).toBe(true);
  });

  it("compares compatible monthly earnings and refuses incompatible measures", () => {
    const reference = findPlfsReference({ geography: "all-india", sector: "rural-urban" });
    const ok = compareWithPublishedMean({
      userValue: 45397.3,
      userMeasure: "monthly-reported-earnings",
      reference,
    });
    expect(ok.status).toBe("ok");
    if (ok.status === "ok") {
      expect(ok.earningsMultiple).toBeCloseTo(2, 2);
      expect(ok.absoluteDifference).toBeCloseTo(22698.65, 2);
    }
    expect(
      compareWithPublishedMean({
        userValue: 80000,
        userMeasure: "monthly-take-home",
        reference,
      }).status
    ).toBe("incompatible-measure");
  });

  it("handles missing datasets, stale data, invalid metadata and zero references", () => {
    expect(compareWithPublishedMean({ userValue: 1, userMeasure: "monthly-reported-earnings", reference: undefined }).status).toBe(
      "missing-dataset"
    );
    const reference = findPlfsReference({ geography: "all-india", sector: "rural-urban" })!;
    expect(compareWithPublishedMean({ userValue: 1, userMeasure: "monthly-reported-earnings", reference, asOf: "2030-01-01" }).status).toBe(
      "stale-data"
    );
    expect(validateAggregateRecord({ ...reference, source: "", limitations: [] }).length).toBeGreaterThan(0);
    expect(isStaleRecord(reference, "2027-01-01")).toBe(false);
    expect(
      compareWithPublishedMean({
        userValue: 1000,
        userMeasure: "monthly-reported-earnings",
        reference: { ...reference, value: 0 },
      }).status
    ).toBe("zero-reference");
  });

  it("refuses missing commercial permission, unweighted means and percentiles from averages", () => {
    const reference = findPlfsReference({ geography: "all-india", sector: "rural-urban" })!;
    expect(missingCommercialPermission({ ...reference, licenceStatus: "missing-commercial-permission" })).toBe(true);
    expect(isPublishableRecord({ ...reference, licenceStatus: "missing-commercial-permission" })).toBe(false);
    expect(unweightedMeanOfMeans().ok).toBe(false);
    expect(weightedMean([{ mean: 10, weight: 1 }, { mean: 30, weight: 3 }])).toEqual({ ok: true, value: 25 });
    expect(refusePercentileFromAverage().status).toBe("unsupported-percentile");
    expect(ageCohortStatus().available).toBe(false);
    expect(ageCohortStatus().reason).toMatch(/age/i);
    expect(findPlfsReference({ geography: "chandigarh", sector: "rural" })).toBeUndefined();
  });

  it("places tax-return salary in a published filer band without calling it a national percentile", () => {
    const placed = taxBandPlacement(1_200_000, taxSalaryBands());
    expect(placed.status).toBe("ok");
    if (placed.status === "ok") {
      expect(placed.band.bandLabel).toContain("10,00,000");
      expect(placed.note).toMatch(/not a percentile of India/);
    }
  });
});

describe("survey safeguards", () => {
  it("applies the publication thresholds and band uncertainty", () => {
    expect(cohortPublicationLevel(29).level).toBe("suppressed");
    expect(cohortPublicationLevel(30).level).toBe("broad");
    expect(cohortPublicationLevel(100).level).toBe("median-bands");
    expect(cohortPublicationLevel(250).level).toBe("detailed-eligible");
    expect(salaryBandUncertainty("10L-15L")).toMatch(/cannot support an exact percentile/);
    expect(salaryBand(299_999)).toBe("under-3L");
    expect(salaryBand(300_000)).toBe("3L-6L");
    expect(salaryBand(999_999)).toBe("6L-10L");
    expect(salaryBand(1_000_000)).toBe("10L-15L");
    expect(salaryBand(6_000_000)).toBe("60L-plus");
  });

  it("withholds overlapping slices that would allow a differencing attack", () => {
    const result = protectAgainstDifferencing([
      { filters: { region: "south" }, count: 40 },
      { filters: { region: "south", role: "engineering" }, count: 35 },
    ]);
    expect(result.withheld.length).toBeGreaterThan(0);
  });
});

describe("share cards and reality metrics", () => {
  it("keeps salary amounts off the default published-benchmark card", () => {
    const cards = publishedBenchmarkCards({ multiple: 1.4, referenceYear: "2025", sourceLabel: "MoSPI PLFS published average" });
    const text = `${JSON.stringify(cards!.card)} ${cardSummaryText(cards!.card)}`;
    expect(text).not.toMatch(/₹|\d,\d{2,}/);
    expect(text).not.toContain("45397");
    expect(text).toMatch(/not a national percentile/);
    expect(runwayCards({ months: 6.2 })!.card.primaryValue).toBe("6.2 months");
    const hike = hikeDisposableCards({ salaryChangePercent: 10, disposableChangePercent: 6.4 });
    const hikeText = `${JSON.stringify(hike!.card)} ${cardSummaryText(hike!.card)}`;
    expect(hikeText).not.toMatch(/₹/);
    expect(hikeText).toMatch(/10%/);
  });

  it("computes transparent reality metrics without a composite score", () => {
    const metrics = realityMetrics({
      monthlyTakeHome: 80_000,
      monthlyExpenses: 50_000,
      monthlyFixedCommitments: 10_000,
      liquidSavings: 150_000,
    });
    expect("error" in metrics).toBe(false);
    if ("error" in metrics) return;
    expect(metrics.monthlySurplus).toBe(30_000);
    expect(metrics.annualSurplus).toBe(360_000);
    expect(metrics.liquidSavingsRunwayMonths).toBe(3);
    expect(metrics.fixedCommitmentRatio).toBeCloseTo(0.125);
  });
});
