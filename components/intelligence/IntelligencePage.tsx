import { Container } from "@/components/ui";
import { INTELLIGENCE_TEMPLATES } from "@/lib/intelligence/reports";
import { MIN_COHORT_SIZE } from "@/lib/financial/benchmarking/benchmark";

export function ToollessPage() {
  return (
    <div className="flex flex-1 flex-col">
      <Container className="max-w-3xl space-y-6 py-8 sm:py-12">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Salary intelligence</h1>
        <p className="text-base leading-relaxed text-foreground-secondary">
          SalaryExit has no observed salary cohort large enough to publish. This page shows no percentile, average or
          ranking. Calculator examples are modelled estimates, not survey findings.
        </p>
        <section aria-labelledby="templates-heading" className="space-y-2">
          <h2 id="templates-heading" className="text-lg font-semibold text-foreground">
            Report templates
          </h2>
          <p className="text-sm leading-relaxed text-foreground-secondary">
            A template can publish a group only after at least {MIN_COHORT_SIZE} approved anonymous contributions fall in
            it. Smaller groups stay unpublished.
          </p>
          <ul className="list-inside list-disc text-sm text-foreground-secondary">
            {INTELLIGENCE_TEMPLATES.map((template) => (
              <li key={template.id}>{template.title}</li>
            ))}
          </ul>
        </section>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          Sources and the separation of observed, modelled and synthetic development data are recorded in the salary
          intelligence note used for this release. Nothing on this page is tax or legal advice.
        </p>
      </Container>
    </div>
  );
}
