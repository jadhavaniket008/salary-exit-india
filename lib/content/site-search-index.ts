/**
 * Flat index for the homepage search — calculators, tools, goals, guides, hubs,
 * LPA pages. Build it on the server only: it pulls in the large content configs.
 */

import { CALCULATOR_REGISTRY } from "@/lib/calculator-registry";
import { TOOL_REGISTRY } from "@/lib/tools/registry";
import { JOURNEYS, journeyPath } from "@/lib/journeys";
import type { SearchItem } from "@/lib/content/site-search";
import { LPA_LANDING_PAGES } from "@/lib/content/lpa-pages.config";
import { SALARY_ENOUGH_PAGES } from "@/lib/content/salary-enough-pages.config";
import { lpaLandingPath, salaryEnoughPath } from "@/lib/routes/landing-routes";
import { GUIDE_ARTICLES, GUIDE_HUBS, guideArticlePath } from "@/lib/content/guides-registry";

export type { SearchItem };

export function getSiteSearchIndex(): SearchItem[] {
  const calculators: SearchItem[] = Object.values(CALCULATOR_REGISTRY).map((c) => ({
    title: c.label,
    href: c.path,
    category: "Calculator",
    keywords: [c.shortLabel, c.seo.title, ...(c.seo.keywords ?? [])].join(" "),
  }));

  const hubs: SearchItem[] = (Object.keys(GUIDE_HUBS) as (keyof typeof GUIDE_HUBS)[]).map(
    (k) => ({
      title: GUIDE_HUBS[k].title,
      href: GUIDE_HUBS[k].path,
      category: "Hub",
      keywords: [GUIDE_HUBS[k].seo.title, GUIDE_HUBS[k].description].join(" "),
    })
  );

  const guides: SearchItem[] = GUIDE_ARTICLES.map((a) => ({
    title: a.title,
    href: guideArticlePath(a),
    category: "Guide",
    keywords: [a.description, ...a.keywords].join(" "),
  }));

  const lpa: SearchItem[] = LPA_LANDING_PAGES.map((p) => ({
    title: `${p.lpa} LPA in-hand (estimate)`,
    href: lpaLandingPath(p.slug),
    category: "Landing",
    keywords: [p.seo.title, ...(p.seo.keywords ?? []), "LPA", "in hand"].join(" "),
  }));

  const salaryEnough: SearchItem[] = SALARY_ENOUGH_PAGES.map((p) => ({
    title: p.seo.title,
    href: salaryEnoughPath(p.slug),
    category: "Landing",
    keywords: [p.seo.description, ...(p.seo.keywords ?? []), "salary enough", p.city.name].join(" "),
  }));

  const calculatorPaths = new Set(calculators.map((c) => c.href));
  const tools: SearchItem[] = Object.values(TOOL_REGISTRY)
    .filter((tool) => tool.indexable && !calculatorPaths.has(tool.path))
    .map((tool) => ({
      title: tool.label,
      href: tool.path,
      category: "Tool",
      keywords: [tool.h1, tool.seoTitle, ...tool.keywords].join(" "),
    }));

  const goals: SearchItem[] = JOURNEYS.map((journey) => ({
    title: journey.title,
    href: journeyPath(journey.id),
    category: "Goal",
    keywords: [journey.summary, ...journey.steps.map((s) => s.label)].join(" "),
  }));

  return [...calculators, ...tools, ...goals, ...hubs, ...guides, ...lpa, ...salaryEnough];
}
