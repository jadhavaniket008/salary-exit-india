/**
 * Salary intelligence templates. A published figure needs an observed cohort of
 * at least MIN_COHORT_SIZE approved survey bands. Synthetic records are allowed
 * only when the caller labels them as development data. Nothing here invents a
 * market percentile.
 */

import { MIN_COHORT_SIZE } from "@/lib/financial/benchmarking/benchmark";
import {
  summariseSurvey,
  type SurveyDimension,
  type SurveyRecord,
} from "@/lib/financial/benchmarking/survey";

export const INTELLIGENCE_TEMPLATES = [
  { id: "hike", title: "India Salary Hike Report", dimensions: ["hikeBand", "experienceBand"] as const },
  { id: "job-switch", title: "Job Switch Compensation Report", dimensions: ["jobSwitchHikeBand", "role"] as const },
  { id: "city", title: "Salary versus City Report", dimensions: ["city", "salaryBand"] as const },
  { id: "technology", title: "Technology Salary Report", dimensions: ["industry", "salaryBand"] as const },
  { id: "remote", title: "Remote Work Compensation Report", dimensions: ["workArrangement", "salaryBand"] as const },
] as const;

export type IntelligenceTemplateId = (typeof INTELLIGENCE_TEMPLATES)[number]["id"];
export type DataKind = "observed" | "modelled" | "synthetic-development";

export type IntelligenceReport = {
  template: IntelligenceTemplateId;
  title: string;
  dataKind: DataKind;
  publishable: boolean;
  note: string;
  groups: { key: Partial<Record<SurveyDimension, string>>; count: number }[];
  suppressed: boolean;
};

export function buildIntelligenceReport(input: {
  template: IntelligenceTemplateId;
  records: readonly SurveyRecord[];
  dataKind: DataKind;
}): IntelligenceReport {
  const template = INTELLIGENCE_TEMPLATES.find((item) => item.id === input.template)!;
  if (input.dataKind === "modelled") {
    return {
      template: template.id,
      title: template.title,
      dataKind: "modelled",
      publishable: false,
      note: "Modelled calculator examples are not survey findings and are not published as salary intelligence.",
      groups: [],
      suppressed: false,
    };
  }
  if (input.dataKind === "synthetic-development" && process.env.NODE_ENV === "production") {
    return {
      template: template.id,
      title: template.title,
      dataKind: "synthetic-development",
      publishable: false,
      note: "Synthetic development data is not shown on the production site.",
      groups: [],
      suppressed: false,
    };
  }

  const summary = summariseSurvey(input.records, template.dimensions);
  const enough = input.records.length >= MIN_COHORT_SIZE && summary.groups.length > 0;
  const synthetic = input.dataKind === "synthetic-development";
  return {
    template: template.id,
    title: template.title,
    dataKind: input.dataKind,
    publishable: enough && !synthetic && input.dataKind === "observed",
    note: synthetic
      ? "Synthetic development data. These counts are invented for testing and are not salaries in India."
      : enough
        ? `Observed anonymous bands. Groups smaller than ${MIN_COHORT_SIZE} are omitted.`
        : `No group reaches ${MIN_COHORT_SIZE} approved contributions, so no figure is published.`,
    groups: enough || synthetic ? summary.groups : [],
    suppressed: summary.hasSuppressedGroups,
  };
}

/** Labelled fixtures for tests and local development. Never a market claim. */
export function syntheticDevelopmentRecords(count: number): SurveyRecord[] {
  return Array.from({ length: count }, (_, index) => ({
    consentVersion: "draft-1",
    salaryBand: "10L-15L",
    variableShareBand: "up-to-10",
    experienceBand: "5-7",
    industry: "it-software",
    role: "engineering",
    region: "south",
    workArrangement: index % 3 === 0 ? "remote" : "hybrid",
    hikeBand: "5-to-10",
    fixedPayBand: "10L-15L",
    variablePayBand: "none",
    city: "not-reported",
    ageBand: "not-reported",
    jobSwitchHikeBand: "not-reported",
    submissionQuarter: "2027-Q1",
  }));
}
