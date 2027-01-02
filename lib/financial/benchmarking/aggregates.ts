/**
 * Published aggregate records. Percentiles are never derived from these averages.
 */

import type { EarningsMeasure } from "./measures";

export type LicenceStatus =
  | "permitted-category-a"
  | "permitted-attribution"
  | "permitted-cc-by-4.0"
  | "missing-commercial-permission"
  | "excluded";

export type AggregateRecord = {
  id: string;
  source: string;
  sourceUrl: string;
  sourceTable: string;
  referenceYear: number | string;
  measurementPeriod: string;
  population: string;
  earningsDefinition: EarningsMeasure | string;
  currency: string;
  statisticType: string;
  value: number;
  geography: string;
  geographyLabel?: string;
  sector?: string;
  sex?: string;
  occupation?: string;
  occupationLabel?: string;
  sampleSize: number | null;
  effectiveSampleSize: number | null;
  weightingMethodology: string;
  licenceStatus: LicenceStatus | string;
  verificationStatus: string;
  lastReviewedDate: string;
  reviewStatus?: string;
  limitations: readonly string[];
  bandLabel?: string;
  bandLowExclusive?: number;
  bandHighInclusive?: number;
};

export type DatasetFile = {
  datasetId: string;
  version: string;
  records: AggregateRecord[];
};

const REQUIRED_TEXT = [
  "id",
  "source",
  "sourceUrl",
  "sourceTable",
  "measurementPeriod",
  "population",
  "earningsDefinition",
  "currency",
  "statisticType",
  "geography",
  "weightingMethodology",
  "licenceStatus",
  "verificationStatus",
  "lastReviewedDate",
] as const;

const PERMITTED = new Set(["permitted-category-a", "permitted-attribution", "permitted-cc-by-4.0"]);

export function validateAggregateRecord(record: AggregateRecord): string[] {
  const errors: string[] = [];
  for (const key of REQUIRED_TEXT) {
    const value = record[key];
    if (typeof value !== "string" || !value.trim()) errors.push(`${key} is required.`);
  }
  if (record.referenceYear === undefined || record.referenceYear === "") errors.push("referenceYear is required.");
  if (!Number.isFinite(record.value)) errors.push("value must be a finite number.");
  if (!Array.isArray(record.limitations) || record.limitations.length === 0) errors.push("limitations must be stated.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.lastReviewedDate)) errors.push("lastReviewedDate must be YYYY-MM-DD.");
  if (!/^https:\/\//.test(record.sourceUrl)) errors.push("sourceUrl must be an https URL.");
  return errors;
}

export function isPublishableRecord(record: AggregateRecord): boolean {
  return (
    validateAggregateRecord(record).length === 0 &&
    record.verificationStatus === "verified" &&
    PERMITTED.has(record.licenceStatus) &&
    (record.reviewStatus === undefined || record.reviewStatus === "approved")
  );
}

export function todayIsoDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function isStaleRecord(record: AggregateRecord, asOf = todayIsoDate(), maxAgeMonths = 18): boolean {
  const reviewed = Date.parse(`${record.lastReviewedDate}T00:00:00Z`);
  const now = Date.parse(`${asOf}T00:00:00Z`);
  if (!Number.isFinite(reviewed) || !Number.isFinite(now)) return true;
  const ageMs = now - reviewed;
  return ageMs > maxAgeMonths * 30.4375 * 24 * 60 * 60 * 1000;
}

export function missingCommercialPermission(record: AggregateRecord): boolean {
  return record.licenceStatus === "missing-commercial-permission" || !PERMITTED.has(record.licenceStatus);
}
