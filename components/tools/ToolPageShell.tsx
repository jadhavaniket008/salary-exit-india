import type { ReactNode } from "react";
import Link from "next/link";
import { Container } from "@/components/ui";
import { AdSlot } from "@/components/ads/AdSlot";
import { DisclaimerBlock } from "@/components/calculators/DisclaimerBlock";
import { FaqSection } from "@/components/calculators/FaqSection";
import { ReportCalculationErrorLink } from "@/components/calculators/ReportCalculationErrorLink";
import { JsonLd } from "@/components/content/JsonLd";
import { ResultNextSteps } from "@/components/content/ResultNextSteps";
import { MethodologyLink } from "@/components/trust/MethodologyLink";
import { SharedVisitTracker } from "@/components/sharing/SharedVisitTracker";
import { PartnerPlacement } from "@/components/business/PartnerPlacement";
import { breadcrumbJsonLd, webApplicationJsonLd } from "@/lib/seo/structured-data";
import { ROUTES } from "@/lib/routes";
import { getTool, TOOLS_REVIEWED_LABEL, type ToolId } from "@/lib/tools/registry";
import type { FaqItem } from "@/types/faq";

export type SourceLink = {
  label: string;
  url: string;
  /** e.g. "Official", "Secondary", "Proposed" */
  note?: string;
};

type Props = {
  toolId: ToolId;
  /** Which rules this page applies, e.g. "Tax Year 2026–27 rules". */
  ruleLabel?: string;
  /** Interactive tool — usually a client component. */
  children?: ReactNode;
  /** Server-rendered explanatory content (worked examples, assumptions). */
  content?: ReactNode;
  faq?: FaqItem[];
  sources?: SourceLink[];
};

export function ToolPageShell({ toolId, ruleLabel, children, content, faq, sources }: Props) {
  const tool = getTool(toolId);
  return (
    <div className="flex flex-1 flex-col">
      <SharedVisitTracker tool={tool.id} />
      <JsonLd data={webApplicationJsonLd({ name: tool.h1, description: tool.intro, urlPath: tool.path })} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: ROUTES.home },
          { name: "Calculators", path: ROUTES.calculators },
          { name: tool.h1, path: tool.path },
        ])}
      />

      <div className="border-b border-border bg-surface">
        <Container className="max-w-3xl py-6 sm:py-8">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{tool.h1}</h1>
          <p className="mt-2 text-base leading-relaxed text-foreground-secondary">{tool.intro}</p>
          <p className="mt-3 text-xs text-foreground-muted">
            Reviewed {TOOLS_REVIEWED_LABEL}
            {ruleLabel ? ` · ${ruleLabel}` : ""} · <MethodologyLink inline />
          </p>
        </Container>
      </div>

      <section className="py-6 sm:py-10">
        <Container className="max-w-3xl space-y-8">
          {children}

          <PartnerPlacement placement={tool.id} />

          <ResultNextSteps path={tool.path} />

          <AdSlot position="below-result" label="Advertisement" />

          <div className="space-y-8 border-t border-border pt-8">
            {content}

            {sources && sources.length > 0 ? (
              <section aria-labelledby="sources-heading" className="space-y-2">
                <h2 id="sources-heading" className="text-lg font-semibold text-foreground">
                  Sources
                </h2>
                <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
                  {sources.map((s) => (
                    <li key={s.url} className="break-words">
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                        {s.label}
                      </a>
                      {s.note ? <span className="text-foreground-muted"> ({s.note})</span> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {faq && faq.length > 0 ? <FaqSection items={faq} /> : null}

            <nav aria-label="Related tools" className="space-y-2">
              <h2 className="text-lg font-semibold text-foreground">Related tools</h2>
              <ul className="flex flex-wrap gap-2">
                {tool.related.map((r) => (
                  <li key={r.href}>
                    <Link
                      href={r.href}
                      className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-3 text-sm text-foreground hover:bg-surface-subtle"
                    >
                      {r.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <ReportCalculationErrorLink toolName={tool.h1} />
            <DisclaimerBlock />
          </div>
        </Container>
      </section>
    </div>
  );
}
