import Link from "next/link";
import { Container } from "@/components/ui";
import { CALCULATOR_REGISTRY } from "@/lib/calculator-registry";
import { ROUTES } from "@/lib/routes";
import { TOOL_REGISTRY } from "@/lib/tools/registry";
import { JOURNEYS, GUIDE_JOURNEYS } from "@/lib/journeys";
import { GUIDE_ARTICLES, guideArticlePath } from "@/lib/content/guides-registry";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { SITE_CONTENT_LAST_UPDATED, ENGINE_FY_LABEL } from "@/lib/config/site-freshness";
import { MethodologyLink } from "@/components/trust/MethodologyLink";

export const metadata = buildPageMetadata(
  {
    title: "Calculators hub",
    description:
      "India salary, tax regime, PF, HRA, gratuity, leave encashment, notice buyout, final settlement, offer comparison, and hike calculators — powered by a centralized engine.",
    keywords: [
      "India salary calculator",
      "CTC to in-hand",
      "old vs new tax regime",
      "HRA exemption",
      "EPF",
    ],
  },
  { canonicalPath: ROUTES.calculators }
);

/** Card descriptions come from the registries so the directory cannot drift from the pages. */
const descriptions = new Map<string, string>([
  ...Object.values(TOOL_REGISTRY).map((tool) => [tool.path, tool.intro] as const),
  ...Object.values(CALCULATOR_REGISTRY).map((c) => [c.path, c.seo.description] as const),
]);

export default function CalculatorsHubPage() {
  return (
    <div className="flex flex-1 flex-col">
      {/* ── Full-width page header ──────────────────────────────────────── */}
      <div className="border-b border-border bg-surface">
        <Container className="max-w-5xl py-8 sm:py-12">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Calculators
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-foreground-secondary">
            Pick what you are trying to do. Results are estimates, with assumptions stated on each page.
          </p>
          <p className="mt-3 text-sm text-foreground-secondary">
            Prefer reading first?{" "}
            <Link className="font-medium text-accent underline-offset-2 hover:underline" href={ROUTES.salaryGuides}>
              Salary guides
            </Link>
            {", "}
            <Link className="font-medium text-accent underline-offset-2 hover:underline" href={ROUTES.taxGuides}>
              tax guides
            </Link>
            {", or "}
            <Link className="font-medium text-accent underline-offset-2 hover:underline" href={ROUTES.jobSwitchGuides}>
              job switch guides
            </Link>
            . Formula scope: <MethodologyLink inline />.
          </p>
          <p className="mt-3 text-xs text-foreground-muted">
            {ENGINE_FY_LABEL} · Reviewed {SITE_CONTENT_LAST_UPDATED}
          </p>
          <nav aria-label="Jump to a goal" className="mt-5">
            <ul className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {JOURNEYS.map((journey) => (
                <li key={journey.id}>
                  <a
                    href={`#${journey.id}`}
                    className="flex h-full min-h-11 items-center rounded-lg border border-border bg-surface px-3 text-sm text-foreground hover:bg-surface-subtle"
                  >
                    {journey.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </Container>
      </div>

      {/* ── One section per goal ────────────────────────────────────────── */}
      <div className="py-8 sm:py-12">
        <Container className="max-w-5xl space-y-12">
          {JOURNEYS.map((journey) => {
            const guides = GUIDE_ARTICLES.filter(
              (article) => GUIDE_JOURNEYS[guideArticlePath(article)]?.journey === journey.id
            );
            return (
              <section key={journey.id} id={journey.id} aria-labelledby={`${journey.id}-heading`} className="scroll-mt-20">
                <h2 id={`${journey.id}-heading`} className="text-xl font-bold text-foreground sm:text-2xl">
                  {journey.title}
                </h2>
                <p className="mt-1 text-sm text-foreground-secondary">{journey.summary}</p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {journey.steps.map((s) => (
                    <li key={s.href}>
                      <Link
                        href={s.href}
                        className="group flex h-full flex-col rounded-xl border border-border bg-surface p-5 shadow-sm transition-colors hover:border-accent/40 hover:shadow-md"
                      >
                        <span className="text-sm font-bold text-foreground group-hover:text-accent">{s.label}</span>
                        <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-foreground-secondary">
                          {descriptions.get(s.href)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {guides.length > 0 ? (
                  <div className="mt-4">
                    <h3 className="text-sm font-semibold text-foreground">Guides for this goal</h3>
                    <ul className="mt-1 grid gap-x-6 sm:grid-cols-2">
                      {guides.map((article) => (
                        <li key={article.segment}>
                          <Link
                            href={guideArticlePath(article)}
                            className="flex min-h-11 items-center py-1 text-sm text-accent underline-offset-2 hover:underline"
                          >
                            {article.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>
            );
          })}
        </Container>
      </div>
    </div>
  );
}
