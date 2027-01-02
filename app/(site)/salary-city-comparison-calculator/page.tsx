import { CityComparisonClient } from "@/components/city/CityComparisonClient";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { PF_OFFICIAL_SOURCE } from "@/lib/config/pf";
import { CITY_EXAMPLES } from "@/lib/financial/relocation/examples";
import { parseCosts, parseSide } from "@/lib/financial/relocation/form";
import { compareRelocation } from "@/lib/financial/relocation/simulator";
import { formatPercent } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("cityComparison");

function workedExample() {
  const example = CITY_EXAMPLES[0];
  const a = parseSide(example.a).input;
  const b = parseSide(example.b).input;
  const costs = parseCosts(example.costs).costs;
  if (!a || !b || !costs) return null;
  return { label: example.label, result: compareRelocation({ a, b, costs }) };
}

function WorkedExample() {
  const example = workedExample();
  if (!example) return null;
  const { a, b, breakEven, relocation, monthlySurplusDifference } = example.result;
  const recovery = relocation.recoveryMonths;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-foreground">Illustrative example: {example.label}</h2>
      <p className="text-sm text-foreground-secondary">
        The costs are invented to show the method. They are not averages for either city. Both sides use the new regime with three office days a week.
      </p>
      <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
        <li>A: {formatInr(a.monthlyTakeHome)} take-home minus {formatInr(a.monthlySpend)} spend leaves {formatInr(a.monthlySurplus)} a month.</li>
        <li>B: {formatInr(b.monthlyTakeHome)} take-home minus {formatInr(b.monthlySpend)} spend leaves {formatInr(b.monthlySurplus)} a month.</li>
        <li>
          B is {formatInr(Math.abs(monthlySurplusDifference))} a month {monthlySurplusDifference >= 0 ? "ahead" : "behind"}.
          {breakEven.annualCtc !== null
            ? ` Keeping A’s surplus in B needs a CTC of about ${formatInr(breakEven.annualCtc)} (${formatPercent(breakEven.hikePercent, 1)} above A).`
            : ""}
        </li>
        <li>
          Cash to move is {formatInr(relocation.initialCashRequired)}, of which {formatInr(relocation.refundableDeposit)} is a refundable deposit.
          {recovery === null
            ? " The moving costs are never recovered at this surplus."
            : ` The ${formatInr(relocation.netMovingCost)} of unreimbursed costs is recovered in ${recovery} months.`}
        </li>
      </ul>
    </section>
  );
}

export default function SalaryCityComparisonPage() {
  return (
    <ToolPageShell
      toolId="cityComparison"
      ruleLabel="Tax Year 2026–27 rules"
      content={
        <>
          <WorkedExample />
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">How the comparison works</h2>
            <p className="text-sm text-foreground-secondary">
              Your monthly surplus is take-home pay from fixed salary minus everything you spend. To find the pay you need elsewhere, the tool adds your current surplus to your expected spend there, then searches for the CTC whose estimated take-home reaches that total. Expected variable pay appears in the annual figures, not the monthly one.
            </p>
            <p className="text-sm text-foreground-secondary">
              A refundable rent deposit counts toward the cash you need on day one but not toward expenses. A joining bonus is taxed as salary. A relocation reimbursement is assumed to offset moving costs.
            </p>
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">What it does not know</h2>
            <p className="text-sm text-foreground-secondary">
              SalaryExit has no current, reliable city cost data, so no rent or living costs are filled in for you. City names are only labels. Check rents in the neighbourhoods you would actually live in. The estimate does not cover HRA exemption under the old regime, state-specific professional tax slabs, inflation, school admission fees or investment returns.
            </p>
          </section>
        </>
      }
      faq={[
        {
          question: "Does choosing a city fill in average costs?",
          answer: "No. City names are labels only. Every cost is one you enter, because we do not have current city data we can stand behind.",
        },
        {
          question: "Is the refundable deposit treated as a cost?",
          answer: "No. It is part of the cash you need up front, but it is left out of expenses, first-year surplus and recovery time.",
        },
        {
          question: "Why is the required CTC higher than the increase in my costs?",
          answer: "Extra salary is taxed, and CTC also includes items such as employer PF and gratuity that do not reach your bank each month.",
        },
        {
          question: "What does recovery time mean?",
          answer: "It is how many months of higher surplus it takes to repay unreimbursed moving costs, after any joining bonus. If the destination does not leave you more, it is never recovered.",
        },
      ]}
      sources={[
        { label: "Income Tax Department, Government of India", url: "https://www.incometax.gov.in/", note: "Official" },
        { label: "EPF wage ceiling press release, PIB", url: PF_OFFICIAL_SOURCE, note: "Official" },
      ]}
    >
      <CityComparisonClient />
    </ToolPageShell>
  );
}
