import { FEATURE_FLAGS } from "@/lib/feature-flags";
import { MIN_COHORT_SIZE } from "@/lib/financial/benchmarking/benchmark";

export function BenchmarkUnavailableNotice() {
  return (
    <section
      aria-labelledby="benchmark-status-heading"
      className="space-y-2 rounded-xl border border-border-strong bg-surface p-5"
    >
      <h2 id="benchmark-status-heading" className="text-lg font-semibold text-foreground">
        Published averages are available. Percentiles are not.
      </h2>
      <p className="text-sm leading-relaxed text-foreground-secondary">
        SalaryExit can compare monthly reported earnings with verified MoSPI PLFS averages. It still shows no salary
        percentile, ranking or “you are underpaid” verdict, because those need a distribution that these published
        averages do not provide. You can also test an offer against a range you trust, and against your own expenses.
      </p>
    </section>
  );
}

export function SurveyNotice({ collecting = false }: { collecting?: boolean }) {
  if (collecting) return null;
  return (
    <section aria-labelledby="survey-heading" className="space-y-2">
      <h2 id="survey-heading" className="text-lg font-semibold text-foreground">
        Anonymous salary survey: not collecting yet
      </h2>
      <p className="text-sm leading-relaxed text-foreground-secondary">
        Contributions are not being collected.{" "}
        {FEATURE_FLAGS.salarySurvey
          ? "The survey flag is on, but storage or the withdrawal secret is not configured, so nothing can be received."
          : "The survey is switched off."}
      </p>
      <p className="text-sm leading-relaxed text-foreground-secondary">The design for a future survey:</p>
      <ul className="list-inside list-disc space-y-1 text-sm leading-relaxed text-foreground-secondary">
        <li>Nothing is accepted without explicit consent.</li>
        <li>
          Only bands and broad categories are kept: salary, experience, industry, role, region, work arrangement, fixed
          and variable split, last hike, optional age band and optional job-switch hike.
        </li>
        <li>No names, employers, PAN, Aadhaar or date of birth.</li>
        <li>Groups with fewer than {MIN_COHORT_SIZE} responses are not published.</li>
        <li>Voluntary contributions would be labelled as SalaryExit contributions, not as national estimates.</li>
      </ul>
    </section>
  );
}
