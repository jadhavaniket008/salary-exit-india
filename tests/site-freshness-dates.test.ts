import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { PF_REVIEWED_ISO } from "@/lib/config/pf";
import {
  PF_MODEL_LAST_UPDATED,
  PF_MODEL_LAST_UPDATED_ISO,
  SITE_CONTENT_LAST_UPDATED,
  SITE_CONTENT_LAST_UPDATED_ISO,
} from "@/lib/config/site-freshness";
import { ROUTES } from "@/lib/routes";
import { TOOL_REGISTRY, TOOLS_REVIEWED_ISO } from "@/lib/tools/registry";
import { generateInHandSalaryModel } from "@/lib/growth/in-hand-salary-model";

describe("site freshness date separation", () => {
  it("keeps July 2026 content review distinct from October 2026 PF model revision", () => {
    expect(SITE_CONTENT_LAST_UPDATED).toBe("July 2026");
    expect(SITE_CONTENT_LAST_UPDATED_ISO).toBe("2026-07-01");
    expect(PF_MODEL_LAST_UPDATED_ISO).toBe(PF_REVIEWED_ISO);
    expect(PF_MODEL_LAST_UPDATED_ISO).toBe("2026-10-14");
    expect(PF_MODEL_LAST_UPDATED).toBe("14 October 2026");
    expect(SITE_CONTENT_LAST_UPDATED_ISO).not.toBe(PF_MODEL_LAST_UPDATED_ISO);
  });

  it("sets substantive editorial lastmod only on the revised pages for each date", () => {
    const entries = sitemap();
    const expected = new Set([ROUTES.offerComparisonCalculator, ROUTES.privacyPolicy,
      "/lpa/18-lpa-in-hand-salary", "/lpa/45-lpa-in-hand-salary"]);
    const updated = entries.filter((entry) => {
      const iso = entry.lastModified instanceof Date ? entry.lastModified.toISOString().slice(0, 10) : entry.lastModified;
      return iso === "2026-12-20";
    });
    expect(new Set(updated.map((entry) => new URL(entry.url).pathname))).toEqual(expected);
    const guidePaths = new Set([
      "/job-switch-guides/compare-job-offers-beyond-ctc",
      "/salary-guides/what-reduces-your-in-hand-salary",
      "/salary-guides/pf-withdrawal-rules-explained",
    ]);
    const updatedGuides = entries.filter((entry) => entry.lastModified instanceof Date && entry.lastModified.toISOString().slice(0, 10) === "2026-12-22");
    expect(new Set(updatedGuides.map((entry) => new URL(entry.url).pathname))).toEqual(guidePaths);
    const toolPaths = new Set<string>(
      Object.values(TOOL_REGISTRY).filter((tool) => tool.indexable).map((tool) => tool.path));
    for (const entry of entries) {
      const path = new URL(entry.url).pathname;
      if (expected.has(path) || guidePaths.has(path)) continue;
      const iso = toolPaths.has(path) ? TOOLS_REVIEWED_ISO : SITE_CONTENT_LAST_UPDATED_ISO;
      expect(entry.lastModified).toEqual(new Date(`${iso}T00:00:00.000Z`));
    }
  });

  it("homepage report route and model scenario count stay aligned for promo copy", () => {
    expect(ROUTES.inHandSalaryModelReport).toBe("/reports/india-in-hand-salary-model-2026");
    const model = generateInHandSalaryModel();
    expect(model.salaryLevelRows).toHaveLength(72);
  });
});
