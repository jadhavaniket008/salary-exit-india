import { SalaryStructureClient } from "@/components/regulatory/SalaryStructureClient";
import { ToolPageShell } from "@/components/tools/ToolPageShell";
import { SOURCES } from "@/lib/financial/regulatory/sources";
import {
  evaluateStructures,
  HRA_50_PERCENT_CITIES,
  STRUCTURE_EXAMPLE,
} from "@/lib/financial/regulatory/structure";
import { formatInr } from "@/lib/format-inr";
import { toolMetadata } from "@/lib/tools/metadata";

export const metadata = toolMetadata("salaryStructureOptimiser");

export default function SalaryStructureOptimiserPage() {
  const input = STRUCTURE_EXAMPLE;
  const [newNow, newNps, oldNow] = evaluateStructures(input);

  return (
    <ToolPageShell
      toolId="salaryStructureOptimiser"
      ruleLabel="Tax Year 2026–27 rules"
      content={
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Worked example (illustrative)</h2>
            <p className="text-sm leading-relaxed text-foreground-secondary">
              Fixed salary {formatInr(input.grossAnnual)}, Basic {formatInr(input.basicDaAnnual)}, HRA{" "}
              {formatInr(input.hraAnnual)}, rent {formatInr(input.rentAnnual)} in Bengaluru, PF on the ceiling and no other
              deductions.
            </p>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>New regime: tax {formatInr(newNow.annualTax)}, take-home {formatInr(newNow.monthlyTakeHome)} a month.</li>
              <li>
                New regime with {input.npsPercent}% employer NPS ({formatInr(newNps.employerNps)}): tax{" "}
                {formatInr(newNps.annualTax)}, take-home {formatInr(newNps.monthlyTakeHome)} a month, retirement savings{" "}
                {formatInr(newNps.retirementSavings)} a year against {formatInr(newNow.retirementSavings)}.
              </li>
              <li>
                Old regime: HRA exemption {formatInr(oldNow.hraExemption)}, tax {formatInr(oldNow.annualTax)}, take-home{" "}
                {formatInr(oldNow.monthlyTakeHome)} a month.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Eligibility conditions</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>
                <strong>Employer NPS (section 124, earlier 80CCD(2)):</strong> the employer must offer it. Deductible up to
                14% of Basic + DA in the new regime; in the old regime 14% for Central or State Government employees and 10%
                for others.
              </li>
              <li>
                <strong>HRA (Schedule III, earlier section 10(13A)):</strong> old regime only, for rent actually paid. The
                limit is 50% of salary in {HRA_50_PERCENT_CITIES}, and 40% elsewhere.
              </li>
              <li>
                <strong>Leave travel concession:</strong> old regime only. Actual travel cost, within fare limits, for two
                journeys in the 2026–2029 block, with proof.
              </li>
              <li>
                <strong>Own deductions:</strong> section 123 (earlier 80C) up to ₹1.5 lakh, section 126 (earlier 80D),
                additional NPS up to ₹50,000 and self-occupied home-loan interest up to ₹2 lakh, each with its own
                conditions. Old regime only.
              </li>
              <li>Claims are submitted to payroll in Form 124 (earlier 12BB) with evidence.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">Limits</h2>
            <ul className="list-inside list-disc space-y-1 text-sm text-foreground-secondary">
              <li>Your employer must be willing to change the structure; many offer only fixed options.</li>
              <li>Employer cost is held the same. Basic + DA, PF and gratuity are not changed.</li>
              <li>Resident individual under 60. Senior-citizen slabs are not covered.</li>
              <li>Other perquisite and allowance exemptions that were not checked against the law are left out.</li>
              <li>Figures are a full year at current rates, not the part-year effect of a change made mid-year.</li>
            </ul>
          </section>
        </>
      }
      faq={[
        {
          question: "Does more employer NPS raise my take-home?",
          answer: "No. It usually lowers cash in hand and lowers tax, while putting more into your retirement account with withdrawal restrictions.",
        },
        {
          question: "Can I claim HRA without paying rent?",
          answer: "No. The exemption is only for rent you actually pay, and you may be asked for proof.",
        },
        {
          question: "Should I ask to lower PF to get more cash?",
          answer: "This tool does not suggest changing statutory contributions. PF is held the same in every option.",
        },
      ]}
      sources={[SOURCES.incomeTaxAct, SOURCES.incomeTaxRules, SOURCES.scheduleIII, SOURCES.form124, SOURCES.taxRates]}
    >
      <SalaryStructureClient />
    </ToolPageShell>
  );
}
