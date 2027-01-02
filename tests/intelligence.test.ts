import { describe, expect, it } from "vitest";
import { buildIntelligenceReport, INTELLIGENCE_TEMPLATES, syntheticDevelopmentRecords } from "@/lib/intelligence/reports";

describe("salary intelligence templates", () => {
  it("defines the five report templates", () => {
    expect(INTELLIGENCE_TEMPLATES.map((template) => template.id)).toEqual([
      "hike",
      "job-switch",
      "city",
      "technology",
      "remote",
    ]);
  });

  it("publishes nothing from a small observed cohort", () => {
    const report = buildIntelligenceReport({
      template: "technology",
      records: syntheticDevelopmentRecords(12),
      dataKind: "observed",
    });
    expect(report.publishable).toBe(false);
    expect(report.groups).toEqual([]);
  });

  it("labels synthetic development data and does not treat it as publishable", () => {
    const report = buildIntelligenceReport({
      template: "hike",
      records: syntheticDevelopmentRecords(30),
      dataKind: "synthetic-development",
    });
    expect(report.publishable).toBe(false);
    expect(report.note).toMatch(/Synthetic development data/);
    expect(report.groups.length).toBeGreaterThan(0);
  });

  it("keeps modelled examples out of intelligence reports", () => {
    const report = buildIntelligenceReport({
      template: "city",
      records: syntheticDevelopmentRecords(40),
      dataKind: "modelled",
    });
    expect(report.groups).toEqual([]);
    expect(report.publishable).toBe(false);
  });

  it("can mark a large observed cohort publishable after suppression", () => {
    const report = buildIntelligenceReport({
      template: "technology",
      records: syntheticDevelopmentRecords(30),
      dataKind: "observed",
    });
    expect(report.publishable).toBe(true);
    expect(report.groups.every((group) => group.count >= 30)).toBe(true);
  });
});
