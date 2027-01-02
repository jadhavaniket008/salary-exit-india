import type { NextConfig } from "next";
import { LPA_LANDING_PAGES } from "./lib/content/lpa-pages.config";
import { SALARY_ENOUGH_PAGES } from "./lib/content/salary-enough-pages.config";
import { lpaLandingPath, salaryEnoughPath } from "./lib/routes/landing-routes";

/**
 * 301 from legacy root paths (/8-lpa-in-hand-salary) to canonical /lpa/… and /salary-enough/…
 * so internal links and sitemap only use new URLs; old inbound links consolidate without duplicate HTML.
 */
function legacyLandingRedirects(): { source: string; destination: string; permanent: boolean }[] {
  const lpa = LPA_LANDING_PAGES.map((p) => ({
    source: `/${p.slug}`,
    destination: lpaLandingPath(p.slug),
    permanent: true,
  }));
  const enough = SALARY_ENOUGH_PAGES.map((p) => ({
    source: `/${p.slug}`,
    destination: salaryEnoughPath(p.slug),
    permanent: true,
  }));
  return [...lpa, ...enough];
}

/**
 * Send apex → www so `/robots.txt`, `/sitemap.xml`, etc. resolve on one host even if
 * the Vercel project’s domain redirect is off or cached oddly. Safe with www canonical.
 */
function apexToWwwProduction(): {
  source: string;
  has: { type: "host"; value: string }[];
  destination: string;
  permanent: boolean;
}[] {
  return [
    {
      source: "/:path*",
      has: [{ type: "host", value: "salaryexit.in" }],
      destination: "https://www.salaryexit.in/:path*",
      permanent: true,
    },
  ];
}

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Preserve existing campaign and internal links to the former calculator path.
      {
        source: "/calculators/ctc-to-in-hand",
        destination: "/ctc-to-in-hand-calculator",
        permanent: true,
      },
      // Instagram sometimes appends U+FFFD or punctuation to a pasted URL.
      // Only repair known public calculator paths. Next preserves query parameters.
      ...[
        "offer-comparison", "salary-hike", "ctc-to-in-hand", "salary",
        "reverse-salary", "epf", "hra", "gratuity", "leave-encashment",
        "final-settlement", "notice-period-buyout", "old-vs-new-tax-regime",
      ].map((slug) => ({
        source: `/${slug}-calculator((?:%EF%BF%BD|%20|%C2%A0|%0A|%0D|[.,!]){1,5})`,
        destination: `/${slug}-calculator`,
        permanent: false,
      })),
      ...["offer", "compare", "review", "hike"].map((slug) => ({
        source: `/${slug}`,
        destination: slug === "review" ? "/reports/job-offer-review-sample" :
          slug === "hike" ? "/salary-hike-calculator" : "/offer-comparison-calculator",
        permanent: false,
      })),
      ...["offer", "compare", "review", "hike"].map((slug) => ({
        source: `/${slug}((?:%EF%BF%BD|%20|%C2%A0|%0A|%0D|[.,!]){1,5})`,
        destination: slug === "review" ? "/reports/job-offer-review-sample" :
          slug === "hike" ? "/salary-hike-calculator" : "/offer-comparison-calculator",
        permanent: false,
      })),
      ...legacyLandingRedirects(),
      ...apexToWwwProduction(),
    ];
  },
  async rewrites() {
    const key = process.env.INDEXNOW_KEY?.trim();
    if (!key || !/^[A-Za-z0-9_-]+$/.test(key)) return [];
    return [{ source: `/${key}.txt`, destination: "/api/indexnow-key" }];
  },
};

export default nextConfig;
