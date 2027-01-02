import { LabourCodeClient } from "@/components/regulatory/LabourCodeClient";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { LABOUR_CODE_EXAMPLE, simulateLabourCode } from "@/lib/financial/regulatory/labour-code";
import { SOURCES } from "@/lib/financial/regulatory/sources";
import { formatInr } from "@/lib/format-inr";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("labourCodeSalary");

export default function LabourCodeSalaryPage() {
  const input = LABOUR_CODE_EXAMPLE;
  const result = simulateLabourCode(input);
  const [today, gratuityOnly, withPf] = result.scenarios;

  return (
    <ToolPageShell
      toolId="labourCodeSalary"
      ruleLabel="Labour Codes in force from 21 November 2025"
      content={
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Worked example (illustrative)</h2>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              A month of Basic + DA {formatInr(input.basicDa)}, HRA {formatInr(input.hra)} and conveyance{" "}
              {formatInr(input.conveyance)}, with employer PF of {formatInr(result.employerPfInTest)}.
            </p>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>Excluded items: {formatInr(result.test.excluded)} out of total pay of {formatInr(result.test.totalRemuneration)}.</li>
              <li>The 50% limit is {formatInr(result.test.exclusionLimit)}, so {formatInr(result.test.addBack)} is added back and wages are {formatInr(result.test.wages)} (gratuity not counted in total pay).</li>
              <li>Counting gratuity in total pay instead gives wages of {formatInr(result.otherReading.wages)}.</li>
              <li>
                Gratuity for {input.yearsOfService} years moves from {formatInr(today.gratuityAtService.amount)} on Basic + DA to{" "}
                {formatInr(gratuityOnly.gratuityAtService.amount)} on the code wage.
              </li>
              <li>
                If PF were also run on the code wage (a scenario), your PF would go from {formatInr(today.employeePf)} to{" "}
                {formatInr(withPf.employeePf)} and, with CTC unchanged, take-home from {formatInr(today.monthlyTakeHome)} to{" "}
                {formatInr(withPf.monthlyTakeHome)} a month.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">What the wage definition says</h2>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              “Wages” covers all remuneration, including basic pay, dearness allowance and retaining allowance, but leaves
              out a listed set of items such as HRA, conveyance, employer PF contribution, sums for special job expenses,
              statutory bonus, overtime and commission. If the excluded items in that part of the list are more than 50% of
              all remuneration, the excess is added back. Gratuity and retirement benefits are excluded and are not added
              back. It does not require Basic to be 50% of CTC: an allowance that is not on the list is already wages.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Where the guidance is unclear</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>The 30 December 2025 Ministry FAQ example includes gratuity in total remuneration. The 16 March 2026 FAQ says gratuity is not included. You choose which reading to apply.</li>
              <li>FAQs are guidance, not law. Employers may apply them differently.</li>
              <li>No EPFO circular on applying the 50% add-back to PF was found, so any PF change shown is a scenario.</li>
              <li>State rules under the Labour Codes differ, and not every state had final rules at the review date.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Assumptions and limits</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>Performance incentives, variable pay, ESOPs and reimbursements are left out: the December 2025 FAQ says they are not wages. The register used here does not say whether they count in total pay.</li>
              <li>The 50% test uses the employer PF you pay today, even in the PF scenario.</li>
              <li>Gratuity uses 15 days of last-drawn wages per completed year (a part over six months counts), with a ₹20 lakh statutory maximum.</li>
              <li>Take-home uses Tax Year 2026–27 slabs. HRA and other old-regime exemptions are only those you enter as deductions.</li>
              <li>Not modelled: pay in kind, house accommodation value, EDLI and PF administration charges.</li>
            </ul>
          </section>
        </>
      }
      faq={[
        {
          question: "Does Basic have to be 50% of my CTC now?",
          answer: "No. The definition limits how much of your pay can sit in the excluded items. Anything above the 50% limit is treated as wages for the codes; your pay components need not be renamed for that to happen.",
        },
        {
          question: "Will my take-home fall?",
          answer: "Only if something that reduces cash pay rises, such as PF or a gratuity provision inside a fixed CTC. PF on the added-back amount has not been prescribed by an EPFO circular that we found.",
        },
        {
          question: "Is what I type stored or sent anywhere?",
          answer: "The calculation runs in your browser. The figures you type are not saved by this tool or added to the page address.",
        },
      ]}
      sources={[
        SOURCES.wageDefinition,
        SOURCES.faqDecember,
        SOURCES.faqMarch,
        SOURCES.socialSecurityCode,
        SOURCES.codeCommencement,
        SOURCES.stateRules,
        SOURCES.epfoFaq,
      ]}
    >
      <LabourCodeClient />
    </ToolPageShell>
  );
}
