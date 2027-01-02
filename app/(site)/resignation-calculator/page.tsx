import Link from "next/link";
import { ResignationSimulator } from "@/components/resignation/ResignationSimulator";
import { CompareTable } from "@/components/tools/fields";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { formatRunway, runResignationPlan, type ScenarioId } from "@/lib/financial/resignation/engine";
import { EXAMPLE_FORM, parseResignationForm } from "@/lib/financial/resignation/form";
import { monthLabel } from "@/lib/financial/resignation/months";
import { formatInr } from "@/lib/format-inr";
import { ROUTES } from "@/lib/routes";
import { toolMetadata } from "@/lib/tools/metadata";
import type { FaqItem } from "@/types/faq";

export const metadata = toolMetadata("resignation");

/** Fixed start month so the static worked example does not depend on the build date. */
const EXAMPLE_START = "2027-01";

const FAQ: FaqItem[] = [
  {
    question: "Does the calculator tell me whether to resign?",
    answer:
      "No. It only shows how long the money you entered could last under different assumptions. Career, health, family and job-market factors are outside what it can measure.",
  },
  {
    question: "Why is PF or a locked fixed deposit not counted?",
    answer:
      "Restricted savings may not be withdrawable when you need them, or may carry conditions, penalties or tax. They are shown for reference and excluded from every scenario.",
  },
  {
    question: "Why is my final settlement missing from the conservative case?",
    answer:
      "The amount and date of a settlement can change after recoveries, tax and disputes. The conservative case uses only confirmed cash: liquid savings above your reserve plus confirmed receivables.",
  },
  {
    question: "Is tax calculated on the settlement, leave encashment or gratuity?",
    answer:
      "No. Enter the amounts you expect to receive after tax and recoveries. The optional estimators give gross pre-tax figures, so reduce them if tax applies to you.",
  },
  {
    question: "Are my numbers saved?",
    answer:
      "No. The calculation runs in your browser and the values are not put in the link, stored or sent to analytics. The share card shows durations only.",
  },
];

function WorkedExample() {
  const parsed = parseResignationForm(EXAMPLE_FORM);
  if (!parsed.ok) return null;
  const { input } = parsed;
  const plan = runResignationPlan(input);
  const rows: { id: ScenarioId; label: string }[] = [
    { id: "conservative", label: "Conservative" },
    { id: "expected", label: "Expected" },
    { id: "stress", label: "Stress" },
  ];

  return (
    <section aria-labelledby="resignation-example-heading" className="space-y-3">
      <h2 id="resignation-example-heading" className="text-lg font-semibold text-foreground">
        Worked example (illustrative)
      </h2>
      <p className="text-sm leading-relaxed text-foreground-secondary">
        A fictional employee stops being paid in {monthLabel(EXAMPLE_START, 1)} with{" "}
        {formatInr(input.liquidSavings)} of liquid savings and keeps {formatInr(input.emergencyReserve)} as a reserve.
        Monthly expenses are {formatInr(plan.monthlyExpenses)}, with {formatInr(plan.initialCosts)} of one-time costs.
        Settlement-related money of {formatInr(plan.estimatedSettlement)} is expected in{" "}
        {monthLabel(EXAMPLE_START, input.settlementMonth)}, and {formatInr(input.breakIncome)} a month of income from{" "}
        {monthLabel(EXAMPLE_START, input.breakIncomeStartMonth)}. PF and locked deposits of{" "}
        {formatInr(input.restrictedSavings)} are not counted.
      </p>
      <CompareTable
        caption="Illustrative runway by scenario"
        columns={["Runway", "Runs short"]}
        rows={rows.map(({ id, label }) => {
          const runway = plan.scenarios[id].runway;
          return {
            label,
            values: [
              formatRunway(runway),
              runway.kind === "exhausted" ? monthLabel(EXAMPLE_START, runway.exhaustionMonth) : "—",
            ],
          };
        })}
      />
      <p className="text-sm leading-relaxed text-foreground-secondary">
        The stress case delays the settlement by {input.stressDelayMonths} months and raises expenses by{" "}
        {input.stressExpenseIncreasePercent}%. For a {input.breakMonths}-month break, the example needs{" "}
        {formatInr(plan.requiredSavingsExpected)} of liquid savings in the expected case and{" "}
        {formatInr(plan.requiredSavingsConservative)} in the conservative case, both including the reserve.
      </p>
    </section>
  );
}

function Explanation() {
  return (
    <>
      <section aria-labelledby="resignation-method-heading" className="space-y-3">
        <h2 id="resignation-method-heading" className="text-lg font-semibold text-foreground">
          How the runway is calculated
        </h2>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          The simulator walks forward one month at a time for up to 10 years. It starts with liquid savings minus your
          emergency reserve, adds money in the month it is expected, subtracts exit costs in the first month and then
          monthly expenses. The runway is the number of full months before the first month that cannot be paid for.
          Money arriving later does not extend a runway that has already broken.
        </p>
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          <li>Conservative: confirmed cash only, with no settlement or expected income.</li>
          <li>Expected: settlement, salary due, leave encashment, gratuity and income arrive in your chosen months.</li>
          <li>Stress: the settlement is later and expenses are higher, by amounts you set.</li>
          <li>Other scenarios change one thing: no new job, a delayed settlement, or expenses up or down 10% and 20%.</li>
        </ul>
      </section>

      <WorkedExample />

      <section aria-labelledby="resignation-limits-heading" className="space-y-3">
        <h2 id="resignation-limits-heading" className="text-lg font-semibold text-foreground">
          Assumptions and limits
        </h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
          <li>Money received in a month is assumed to arrive in time to pay that month’s expenses.</li>
          <li>Expenses stay flat: no inflation, interest, investment returns or new debt is added.</li>
          <li>No tax is calculated, including tax on settlement or on income during the break.</li>
          <li>Loss of employer health cover is not priced unless you add its cost to insurance.</li>
          <li>
            If you change jobs within the tax year, check for a tax shortfall with the{" "}
            <Link href={ROUTES.jobSwitchTaxCalculator} className="underline underline-offset-2">
              job switch tax calculator
            </Link>
            .
          </li>
          <li>
            Estimate the pieces with the{" "}
            <Link href={ROUTES.finalSettlementCalculator} className="underline underline-offset-2">
              final settlement
            </Link>
            ,{" "}
            <Link href={ROUTES.leaveEncashmentCalculator} className="underline underline-offset-2">
              leave encashment
            </Link>
            ,{" "}
            <Link href={ROUTES.gratuityCalculator} className="underline underline-offset-2">
              gratuity
            </Link>{" "}
            and{" "}
            <Link href={ROUTES.noticePeriodBuyoutCalculator} className="underline underline-offset-2">
              notice buyout
            </Link>{" "}
            calculators.
          </li>
        </ul>
      </section>
    </>
  );
}

export default function ResignationCalculatorPage() {
  return (
    <ToolPageShell
      toolId="resignation"
      ruleLabel="Cash-flow arithmetic only, no tax computed"
      content={<Explanation />}
      faq={FAQ}
    >
      <ResignationSimulator />
    </ToolPageShell>
  );
}
