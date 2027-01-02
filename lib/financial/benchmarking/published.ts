/**
 * Reviewed published aggregates. Government series stay independent of
 * SalaryExit contributor bands. Percentile providers remain unregistered.
 */

import table38 from "@/data/benchmarks/mospi/plfs-2025-table-38.json";
import table51 from "@/data/benchmarks/mospi/plfs-2025-table-51.json";
import historical from "@/data/benchmarks/mospi/plfs-statement-11-historical.json";
import taxBands from "@/data/benchmarks/income-tax/ay-2023-24-table-2-2.json";
import ilostat from "@/data/benchmarks/ilostat/india-employee-earnings.json";
import unavailable from "@/data/benchmarks/methodology/unavailable.json";
import { isPublishableRecord, type AggregateRecord, type DatasetFile } from "./aggregates";

const files = [table38, table51, historical, taxBands, ilostat] as DatasetFile[];

export const PUBLISHED_AGGREGATES: readonly AggregateRecord[] = files.flatMap((file) =>
  file.records.filter(isPublishableRecord)
);

export const UNAVAILABLE_COHORTS = unavailable;

export function publishedRecord(id: string): AggregateRecord | undefined {
  return PUBLISHED_AGGREGATES.find((record) => record.id === id);
}

export function plfsPersonRecords(sector: "rural" | "urban" | "rural-urban" = "rural-urban"): AggregateRecord[] {
  return PUBLISHED_AGGREGATES.filter(
    (record) => record.sourceTable === "Table 38" && record.sex === "person" && record.sector === sector
  );
}

export function plfsGeographyOptions(): { value: string; label: string }[] {
  const seen = new Map<string, string>();
  for (const record of plfsPersonRecords("rural-urban")) {
    seen.set(record.geography, record.geographyLabel ?? record.geography);
  }
  return [...seen.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => (a.value === "all-india" ? -1 : b.value === "all-india" ? 1 : a.label.localeCompare(b.label)));
}

export function occupationOptions(): { value: string; label: string }[] {
  return PUBLISHED_AGGREGATES.filter(
    (record) => record.sourceTable === "Table 51" && record.sex === "person" && record.sector === "rural-urban" && record.occupation !== "all"
  ).map((record) => ({ value: record.occupation!, label: record.occupationLabel ?? record.occupation! }));
}

export function findPlfsReference(input: {
  geography: string;
  sector: "rural" | "urban" | "rural-urban";
  occupation?: string;
}): AggregateRecord | undefined {
  if (input.occupation) {
    return PUBLISHED_AGGREGATES.find(
      (record) =>
        record.sourceTable === "Table 51" &&
        record.sex === "person" &&
        record.sector === input.sector &&
        record.occupation === input.occupation &&
        record.geography === "all-india"
    );
  }
  return PUBLISHED_AGGREGATES.find(
    (record) =>
      record.sourceTable === "Table 38" &&
      record.sex === "person" &&
      record.sector === input.sector &&
      record.geography === input.geography
  );
}

export function historicalPersonSeries(): AggregateRecord[] {
  return PUBLISHED_AGGREGATES.filter(
    (record) => record.sourceTable === "Statement 11" && record.sex === "person" && record.sector === "rural-urban"
  ).sort((a, b) => Number(a.referenceYear) - Number(b.referenceYear));
}

export function taxSalaryBands(): AggregateRecord[] {
  return PUBLISHED_AGGREGATES.filter((record) => record.sourceTable.startsWith("Table 2.2"));
}

export function ilostatPerson(year = 2025): AggregateRecord | undefined {
  return PUBLISHED_AGGREGATES.find((record) => record.id === `ilostat-ear-emta-${year}-person`);
}

export function ageCohortStatus(): { available: false; reason: string } {
  return { available: false, reason: unavailable.ageCohorts.reason };
}
