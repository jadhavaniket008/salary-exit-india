import { BudgetSalaryClient } from "@/components/regulatory/BudgetSalaryClient";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import {
  BUDGET_EXAMPLE,
  buildHypotheticalRuleSet,
  compareBudget,
  ENACTED_RULE_SET,
  type BudgetProfile,
} from "@/lib/financial/regulatory/budget";
import { SOURCES } from "@/lib/financial/regulatory/sources";
import { DEFAULT_BASIC_SHARE_OF_CTC } from "@/lib/financial/salary/package";
import { formatSignedInr } from "@/lib/financial/money";
import { formatInr } from "@/lib/format-inr";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("budgetSalary");

const PROFILE: BudgetProfile = {
  regime: "new",
  pfMode: "statutory-ceiling",
  professionalTaxAnnual: 0,
  otherOldRegimeDeductions: 0,
};

export default function BudgetSalaryPage() {
  const built = buildHypotheticalRuleSet("new", BUDGET_EXAMPLE.hypothesis);
  const example = built.ok
    ? compareBudget(BUDGET_EXAMPLE.grossAnnual, BUDGET_EXAMPLE.grossAnnual * DEFAULT_BASIC_SHARE_OF_CTC, PROFILE, built.ruleSet)
    : null;
  const slabs = ENACTED_RULE_SET.fy.newRegimeSlabs;

  return (
    <ToolPageShell
      toolId="budgetSalary"
      ruleLabel="Enacted: Tax Year 2026–27 rules"
      content={
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Status of Budget 2027</h2>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              As of 31 December 2026, Union Budget 2027 has not been presented, no presentation date has been officially
              announced, and there are no Budget 2027 tax proposals. The only enacted rules here are those for Tax Year
              2026–27. Anything you enter as a what-if is your own assumption.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Enacted new-regime slabs, Tax Year 2026–27</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              {slabs.map((slab, i) => (
                <li key={slab.marginalRate}>
                  {slab.upperInclusive === Number.POSITIVE_INFINITY
                    ? `Above ${formatInr(slabs[i - 1].upperInclusive)}`
                    : i === 0
                      ? `Up to ${formatInr(slab.upperInclusive)}`
                      : `${formatInr(slabs[i - 1].upperInclusive)} to ${formatInr(slab.upperInclusive)}`}
                  : {slab.marginalRate === 0 ? "nil" : `${Math.round(slab.marginalRate * 100)}%`}
                </li>
              ))}
            </ul>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              Standard deduction {formatInr(ENACTED_RULE_SET.fy.standardDeductionNewRegime)}; rebate removes the tax up to
              taxable income of {formatInr(ENACTED_RULE_SET.fy.rebate87ANewRegimeIncomeLimit)}, with marginal relief; 4%
              cess; surcharge above ₹50 lakh.
            </p>
          </section>

          {example ? (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground">Worked example (illustrative what-if, not a proposal)</h2>
              <p className="text-sm leading-relaxed text-foreground-secondary">
                Salary {formatInr(BUDGET_EXAMPLE.grossAnnual)}, Basic + DA 40% of it, PF on the ceiling. Suppose someone
                assumes a standard deduction of {formatInr(BUDGET_EXAMPLE.hypothesis.standardDeduction)} and a nil band up
                to {formatInr(BUDGET_EXAMPLE.hypothesis.limits[0])}. Annual tax is {formatInr(example.current.total)} under
                enacted rules and {formatInr(example.revised.total)} under that assumption, a change of{" "}
                {formatSignedInr(example.monthlyChange)} in monthly take-home.
              </p>
            </section>
          ) : null}

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">How rules will be updated after the Budget is presented</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>Announced changes will be added as a separate rule set marked “Proposed”, with links to the official Budget documents.</li>
              <li>Enacted Tax Year 2026–27 rules will stay as they are, so the two can be compared.</li>
              <li>A proposed set will be marked “Enacted” only after the Finance Act is passed and receives assent, and will be checked again against the final text.</li>
              <li>Your own what-if values are never turned into a proposal.</li>
            </ul>
          </section>
        </>
      }
      faq={[
        {
          question: "What has Budget 2027 changed for salaried people?",
          answer: "Nothing as of 31 December 2026. It has not been presented and no proposals have been published.",
        },
        {
          question: "When will Budget 2027 be presented?",
          answer: "No official date has been announced. 1 February is only a convention.",
        },
        {
          question: "Is my what-if saved or shared?",
          answer: "No. It stays in your browser. A result card shows a percentage only unless you choose to add the amount.",
        },
      ]}
      sources={[SOURCES.preBudget, SOURCES.incomeTaxAct, SOURCES.financeAct2026, SOURCES.taxRates]}
    >
      <BudgetSalaryClient />
    </ToolPageShell>
  );
}
