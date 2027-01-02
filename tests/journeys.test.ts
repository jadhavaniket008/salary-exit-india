import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SALARY_UPDATES } from "@/components/salary-updates/updates-data";
import { CALCULATOR_REGISTRY } from "@/lib/calculator-registry";
import { searchSite } from "@/lib/content/site-search";
import { getSiteSearchIndex } from "@/lib/content/site-search-index";
import { GUIDE_ARTICLES, guideArticlePath } from "@/lib/content/guides-registry";
import { GUIDE_JOURNEYS, JOURNEYS, journeyPath, nextStepsFor } from "@/lib/journeys";
import { ROUTES } from "@/lib/routes";
import { TOOL_REGISTRY } from "@/lib/tools/registry";

const tools = Object.values(TOOL_REGISTRY);
const calculators = Object.values(CALCULATOR_REGISTRY);
const stepPaths = JOURNEYS.flatMap((journey) => journey.steps.map((s) => s.href));
const noindexPaths = new Set<string>([
  ...tools.filter((tool) => !tool.indexable).map((tool) => tool.path),
  ROUTES.offerReviewSampleReport,
  ROUTES.inHandSalaryTableEmbed,
]);

/** A static route exists when the App Router has a page file for it. */
function hasPage(href: string): boolean {
  const segments = href.split(/[?#]/)[0].split("/").filter(Boolean);
  return existsSync(path.join(process.cwd(), "app", "(site)", ...segments, "page.tsx"));
}

describe("user journeys", () => {
  it("defines the eight goals with unique anchors", () => {
    expect(JOURNEYS.map((j) => j.title)).toEqual([
      "Understand my salary",
      "Get a better hike",
      "Compare job offers",
      "Change jobs",
      "Plan my taxes",
      "Understand my payslip",
      "Plan my resignation",
      "Government salary",
    ]);
    expect(new Set(JOURNEYS.map((j) => j.id)).size).toBe(JOURNEYS.length);
  });

  it("places every indexable tool and every calculator in a journey", () => {
    const expected = [...tools.filter((t) => t.indexable), ...calculators].map((t) => t.path);
    expect(expected.filter((p) => !stepPaths.includes(p))).toEqual([]);
  });

  it("links only to real, indexable pages", () => {
    for (const href of [...stepPaths, ...Object.keys(GUIDE_JOURNEYS)]) {
      expect(hasPage(href), href).toBe(true);
      expect(noindexPaths.has(href), href).toBe(false);
    }
    expect(hasPage(ROUTES.calculators)).toBe(true);
  });

  it("gives every guide article a journey and next steps that exist", () => {
    expect(Object.keys(GUIDE_JOURNEYS).sort()).toEqual(GUIDE_ARTICLES.map(guideArticlePath).sort());
    for (const [guide, { next }] of Object.entries(GUIDE_JOURNEYS)) {
      expect(next.length, guide).toBeGreaterThan(0);
      for (const href of next) expect(stepPaths, `${guide} → ${href}`).toContain(href);
    }
  });

  it("suggests other pages as next steps, never a business demo or the current page", () => {
    for (const href of [...stepPaths, ...Object.keys(GUIDE_JOURNEYS)]) {
      const next = nextStepsFor(href);
      if (href === ROUTES.recruiterDemo) {
        expect(next).toBeNull();
        continue;
      }
      expect(next!.links.length, href).toBeGreaterThan(0);
      for (const link of next!.links) {
        expect(link.href, href).not.toBe(href);
        expect(link.href, href).not.toBe(ROUTES.recruiterDemo);
        expect(hasPage(link.href), link.href).toBe(true);
      }
    }
    expect(nextStepsFor(ROUTES.about)).toBeNull();
  });

  it("points the salary updates hub only at finished routes", () => {
    for (const update of SALARY_UPDATES) {
      expect(hasPage(update.link.href), update.link.href).toBe(true);
      expect(noindexPaths.has(update.link.href), update.link.href).toBe(false);
    }
  });
});

describe("site search", () => {
  const index = getSiteSearchIndex();

  it("finds every indexable tool and every goal, and no pilot page", () => {
    const hrefs = new Set(index.map((item) => item.href));
    for (const tool of tools.filter((t) => t.indexable)) expect(hrefs, tool.path).toContain(tool.path);
    for (const journey of JOURNEYS) expect(hrefs).toContain(journeyPath(journey.id));
    expect(hrefs).not.toContain(ROUTES.apiDocs);
  });

  it("matches all words and ranks title matches first", () => {
    expect(searchSite(index, "payslip")[0].href).toBe(ROUTES.payslipAnalyser);
    expect(searchSite(index, "quit job").map((i) => i.href)).toContain(ROUTES.resignationCalculator);
    expect(searchSite(index, "8th pay commission").map((i) => i.href)).toContain(ROUTES.governmentSalary);
    expect(searchSite(index, "zzz-no-match")).toEqual([]);
    expect(searchSite(index, "")).toHaveLength(10);
  });
});
