import { ChallengeClient } from "@/components/challenge/ChallengeClient";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { CHALLENGE_ASSUMPTIONS, evaluateOption, type ChallengeOption } from "@/lib/financial/relocation/challenges";
import { formatInr } from "@/lib/format-inr";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("challenge");

/** Separate from the puzzles, so reading it does not give an answer away. */
const EXAMPLE: Omit<ChallengeOption, "label" | "annualCtc" | "monthlyRent"> = {
  variableTarget: 0,
  payoutPercent: 100,
  joiningBonus: 0,
  monthlyOtherCosts: 20_000,
  officeDaysPerWeek: 0,
  commuteCostPerOfficeDay: 0,
};

function WorkedExample() {
  const lower = evaluateOption({ ...EXAMPLE, label: "₹10 LPA", annualCtc: 1_000_000, monthlyRent: 12_000 });
  const higher = evaluateOption({ ...EXAMPLE, label: "₹12 LPA", annualCtc: 1_200_000, monthlyRent: 28_000 });
  const gap = higher.yearOne - lower.yearOne;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-foreground">Illustrative example of the method</h2>
      <p className="text-sm text-foreground-secondary">
        Compare ₹10 LPA with ₹12,000 rent against ₹12 LPA with ₹28,000 rent, both remote with ₹20,000 of other monthly costs. These figures are fictional.
      </p>
      <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
        <li>₹10 LPA: {formatInr(lower.monthlyTakeHome)} take-home minus {formatInr(lower.monthlyCosts)} leaves {formatInr(lower.monthlySurplus)} a month.</li>
        <li>₹12 LPA: {formatInr(higher.monthlyTakeHome)} take-home minus {formatInr(higher.monthlyCosts)} leaves {formatInr(higher.monthlySurplus)} a month.</li>
        <li>
          Over a year the {gap >= 0 ? "bigger" : "smaller"} package leaves about {formatInr(Math.abs(gap))} more.
        </li>
      </ul>
    </section>
  );
}

export default function ChallengePage() {
  return (
    <ToolPageShell
      toolId="challenge"
      ruleLabel="Tax Year 2026–27 new regime"
      content={
        <>
          <WorkedExample />
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Assumptions in every challenge</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              {CHALLENGE_ASSUMPTIONS.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </section>
        </>
      }
      faq={[
        {
          question: "Are these real offers or city costs?",
          answer: "No. Every salary and cost is fictional. Use the city or salary hike calculator with your own numbers before deciding anything.",
        },
        {
          question: "Do you show how other people answered?",
          answer: "No. Answers are not collected into scores or percentages shown to visitors.",
        },
        {
          question: "What does a friend see if I share a challenge?",
          answer: "The original puzzle. Your answer and any numbers you changed are not part of the link.",
        },
      ]}
    >
      <ChallengeClient />
    </ToolPageShell>
  );
}
