import type { ReactNode } from "react";
import Link from "next/link";
import { Container, Section } from "@/components/ui";
import type { BreadcrumbItem } from "@/lib/seo/breadcrumbs";
import { BreadcrumbNav } from "@/components/content/BreadcrumbNav";
import { AdSlot } from "@/components/ads/AdSlot";
import { JsonLd } from "@/components/content/JsonLd";
import { ResultNextSteps } from "@/components/content/ResultNextSteps";
import { articleJsonLd, faqPageJsonLd, type FaqJsonLdItem } from "@/lib/jsonld";
import { DisclaimerBlock } from "@/components/calculators/DisclaimerBlock";
import { FaqSection } from "@/components/calculators/FaqSection";
import type { FaqItem } from "@/types/faq";
import { ROUTES } from "@/lib/routes";
import type { GuideHubId } from "@/lib/content/guides-registry";
import { getGuideClusterLinks } from "@/lib/content/guide-cluster-links";
import { getSalaryEnoughPageConfig } from "@/lib/content/salary-enough-pages.config";
import { salaryEnoughPath } from "@/lib/routes/landing-routes";

/** One entry in the in-article table of contents — id must match a heading's id in the guide body. */
export type GuideTocEntry = {
  id: string;
  label: string;
};

type Props = {
  title: string;
  intro: string;
  breadcrumbs: BreadcrumbItem[];
  urlPath: string;
  description: string;
  children: ReactNode;
  faq?: FaqItem[];
  showMidAd?: boolean;
  /** Shown under the intro — e.g. "22 March 2025" */
  lastUpdated?: string;
  /** ISO date for <time> when lastUpdated is set */
  lastUpdatedIso?: string;
  publishedIso?: string;
  /** Set to false to hide methodology link */
  methodologyHref?: string | false;
  /** Enables contextual links to salary-enough pages + one calculator (internal linking cluster). */
  guideCluster?: { hub: GuideHubId; segment: string };
  /**
   * Anchor-link table of contents for long guides — only pass this for guides with many
   * h2 sections (roughly 7+). Short guides should omit it; forcing a ToC onto a short
   * article adds noise without helping navigation.
   */
  toc?: GuideTocEntry[];
};

export function GuideArticleShell({
  title,
  intro,
  breadcrumbs,
  urlPath,
  description,
  children,
  faq,
  showMidAd = true,
  lastUpdated,
  lastUpdatedIso,
  publishedIso,
  methodologyHref,
  guideCluster,
  toc,
}: Props) {
  const clusterSpec = guideCluster ? getGuideClusterLinks(guideCluster.hub, guideCluster.segment) : undefined;
  const clusterEnough =
    clusterSpec?.salaryEnoughSlugs
      .map((slug) => {
        const c = getSalaryEnoughPageConfig(slug);
        return c ? { slug, title: c.seo.title, city: c.city.name } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x)) ?? [];

  const faqLd: FaqJsonLdItem[] | null =
    faq && faq.length > 0
      ? faq.map((f) => ({ question: f.question, answer: f.answer }))
      : null;

  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={articleJsonLd({
          headline: title,
          description,
          urlPath,
          datePublished: publishedIso ?? lastUpdatedIso,
          dateModified: lastUpdatedIso,
        })}
      />
      {faqLd ? <JsonLd data={faqPageJsonLd(faqLd)} /> : null}

      <Section className="pt-6 sm:pt-10">
        <Container className="max-w-3xl space-y-8">
          <BreadcrumbNav items={breadcrumbs} />
          <header className="space-y-4">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {title}
            </h1>
            <p className="text-lg leading-relaxed text-foreground-secondary">{intro}</p>
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2 border-b border-border pb-6 text-sm text-foreground-muted">
              <span>
                By{" "}
                <Link href={ROUTES.about} className="font-medium text-foreground-secondary underline underline-offset-2">
                  Aniket Jadhav
                </Link>
              </span>
              {lastUpdated ? (
                <span>
                  Last updated:{" "}
                  <time dateTime={lastUpdatedIso ?? undefined} className="text-foreground-secondary">
                    {lastUpdated}
                  </time>
                </span>
              ) : null}
              {methodologyHref !== false ? (
                <Link
                  href={methodologyHref ?? ROUTES.methodology}
                  className="font-medium text-foreground underline underline-offset-2"
                >
                  Methodology & calculator assumptions
                </Link>
              ) : null}
            </div>
          </header>

          {toc && toc.length > 0 ? (
            <nav aria-label="Table of contents" className="rounded-xl border border-border bg-surface-subtle p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-foreground-muted">In this guide</p>
              <ol className="mt-2 space-y-1.5 text-sm">
                {toc.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="text-foreground-secondary underline underline-offset-2 hover:text-foreground"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}

          <AdSlot position="below-hero" label="Advertisement" />

          {children}

          <ResultNextSteps path={urlPath} />

          {clusterSpec && clusterEnough.length >= 2 ? (
            <section
              aria-labelledby="guide-cluster-links-heading"
              className="rounded-xl border border-border bg-surface p-4"
            >
              <h2
                id="guide-cluster-links-heading"
                className="text-base font-semibold text-foreground"
              >
                Put it in context: city rent + one calculator
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-foreground-secondary">{clusterSpec.intro}</p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-foreground-muted">
                &quot;Is this salary enough?&quot; scenarios
              </p>
              <ul className="mt-2 space-y-2 text-sm text-foreground-secondary">
                {clusterEnough.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={salaryEnoughPath(item.slug)}
                      className="font-medium text-foreground underline underline-offset-2"
                    >
                      {item.title}
                    </Link>
                    <span className="text-foreground-muted"> · {item.city}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm">
                <Link
                  href={clusterSpec.calculatorHref}
                  className="font-semibold text-foreground underline underline-offset-2"
                >
                  {clusterSpec.calculatorLabel}
                </Link>
                <span className="text-foreground-secondary"> — same engines as the rest of SalaryExit.</span>
              </p>
            </section>
          ) : null}

          {showMidAd ? <AdSlot position="mid-content" label="Advertisement" className="my-4" /> : null}

          {faq && faq.length > 0 ? (
            <FaqSection items={faq} />
          ) : null}

          <AdSlot position="before-footer" label="Advertisement" />

          <div className="rounded-xl border border-border bg-surface-subtle p-4 text-sm">
            <p className="font-medium text-foreground">Keep exploring</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-foreground-secondary">
              <Link className="underline underline-offset-2" href="/calculators">
                Browse all calculators
              </Link>
              <Link className="underline underline-offset-2" href="/salary-guides">
                Salary guides hub
              </Link>
              <Link className="underline underline-offset-2" href="/tax-guides">
                Tax guides hub
              </Link>
              <Link className="underline underline-offset-2" href="/job-switch-guides">
                Job switch & exit guides
              </Link>
            </div>
          </div>

          <DisclaimerBlock />
        </Container>
      </Section>
    </div>
  );
}
