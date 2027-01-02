import { AffordabilityCard } from "@/components/benchmark/AffordabilityCard";
import { BenchmarkUnavailableNotice, SurveyNotice } from "@/components/benchmark/BenchmarkNotices";
import { PeerContextCard } from "@/components/benchmark/PeerContextCard";
import { PublishedBenchmarkCard } from "@/components/benchmark/PublishedBenchmarkCard";
import { RangeComparisonCard } from "@/components/benchmark/RangeComparisonCard";
import { SurveyForm } from "@/components/benchmark/SurveyForm";
import { getSurveyGate } from "@/lib/survey/config";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { formatInr } from "@/lib/format-inr";
import { checkAffordability } from "@/lib/financial/benchmarking/affordability";
import { MIN_COHORT_SIZE } from "@/lib/financial/benchmarking/benchmark";
import { compareWithRange } from "@/lib/financial/benchmarking/range";
import { formatPercent, formatSignedInr } from "@/lib/financial/money";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("salaryBenchmark");

const FAQ = [
  {
    question: "Why does this page not show my salary percentile?",
    answer:
      "A percentile needs a distribution. The published PLFS tables used here are averages, so SalaryExit shows differences and multiples against those averages and does not invent a percentile.",
  },
  {
    question: "Is the PLFS average the same as take-home pay?",
    answer:
      "No. PLFS reports average wage or salary earnings in the preceding calendar month for regular wage or salaried employees. Take-home pay, CTC and tax-return salary income are different measures.",
  },
  {
    question: "Are my figures stored or shared?",
    answer: "No. They are used in your browser to calculate the result and are not saved or sent to analytics.",
  },
];

export default function SalaryBenchmarkPage() {
  const range = compareWithRange({ offer: 1_400_000, low: 1_200_000, high: 1_800_000 });
  const afford = checkAffordability({
    annualCtc: 1_400_000,
    variableTarget: 100_000,
    monthlyExpenses: 65_000,
    regime: "new",
  });

  return (
    <ToolPageShell
      toolId="salaryBenchmark"
      ruleLabel="PLFS Calendar Year 2025 published averages; Tax Year 2026–27 rules for take-home estimates"
      faq={FAQ}
      sources={[
        {
          label: "MoSPI PLFS Annual Report 2025, Table 38",
          url: "https://www.mospi.gov.in/uploads/documents/publicationsReports/APPENDIX-A/Table__38.xlsx",
          note: "Official",
        },
        {
          label: "MoSPI copyright policy",
          url: "https://www.mospi.gov.in/CopyrightPolicy",
          note: "Official",
        },
      ]}
      content={
        <>
          <section aria-labelledby="benchmark-example-heading" className="space-y-2">
            <h2 id="benchmark-example-heading" className="text-lg font-semibold text-foreground">
              Illustrative worked example
            </h2>
            {range.ok && range.comparison.positionPercent !== null ? (
              <p className="text-sm leading-relaxed text-foreground-secondary">
                A fictional offer of {formatInr(1_400_000)} against a range of {formatInr(1_200_000)} to{" "}
                {formatInr(1_800_000)} sits {formatPercent(range.comparison.positionPercent, 0)} of the way up, and{" "}
                {formatSignedInr(range.comparison.gapToMidpoint)} from the midpoint.
              </p>
            ) : null}
            {afford.ok ? (
              <p className="text-sm leading-relaxed text-foreground-secondary">
                If that offer is CTC with {formatInr(100_000)} of target variable pay, estimated fixed take-home under
                the new regime is {formatInr(afford.result.monthlyTakeHome)} a month. Against fictional expenses of{" "}
                {formatInr(65_000)}, the difference is {formatSignedInr(afford.result.monthlySurplus)} a month.
              </p>
            ) : null}
          </section>
          <section aria-labelledby="benchmark-data-heading" className="space-y-2">
            <h2 id="benchmark-data-heading" className="text-lg font-semibold text-foreground">
              What these published figures can and cannot do
            </h2>
            <ul className="list-inside list-disc space-y-1 text-sm leading-relaxed text-foreground-secondary">
              <li>They describe regular wage or salaried employees, not every worker or every resident of India.</li>
              <li>They are averages for a stated year, geography and occupation group.</li>
              <li>They do not support a percentile, median or “top x%” claim.</li>
              <li>Tax-return salary bands describe individual filers, not the whole population.</li>
              <li>Groups with fewer than {MIN_COHORT_SIZE} SalaryExit contributions would not be published.</li>
            </ul>
          </section>
          <SurveyNotice collecting={getSurveyGate().enabled} />
        </>
      }
    >
      <BenchmarkUnavailableNotice />
      <PublishedBenchmarkCard />
      <RangeComparisonCard />
      <AffordabilityCard />
      <PeerContextCard />
      {getSurveyGate().enabled ? <SurveyForm /> : null}
    </ToolPageShell>
  );
}
